/**
 * WhatsApp via Meta Cloud API (DecorBuddys' own WhatsApp Business number, no middleman).
 *
 * Env:
 *   WHATSAPP_PROVIDER=meta
 *   META_WA_ACCESS_TOKEN      permanent System User token with whatsapp_business_messaging
 *   META_WA_PHONE_NUMBER_ID   "Phone number ID" from WhatsApp Manager / API Setup
 *   META_WA_TEMPLATES         comma-separated template keys that are approved on Meta,
 *                             e.g. "login_otp,booking_confirmed". Other events are skipped.
 *   META_WA_LANGUAGE          template language code (default "en")
 *   META_WA_API_VERSION       Graph API version (default "v23.0")
 *
 * Template name on Meta = templateKey from MESSAGE_SERVICE_CATALOG (login_otp, booking_confirmed, ...).
 * Body variables {{1}}, {{2}}... are filled in the catalog's `variables` order.
 * Authentication templates (login_otp) also get the OTP on the "Copy code" button.
 */
import { logger } from "@/utils/logger.js";
import type { WhatsAppMessage, WhatsAppPort } from "@/infrastructure/whatsapp/whatsapp.port.js";
import { MESSAGE_SERVICE_CATALOG } from "@/modules/ops/settings/message-service-catalog.js";

type EnvLike = Record<string, string | undefined>;

type MetaConfig = {
    token: string;
    phoneNumberId: string;
    enabledTemplates: Set<string>;
    language: string;
    apiVersion: string;
};

/** Variables that are for SMS only and never go into a WhatsApp template. */
const NON_TEMPLATE_VARIABLES = new Set(["androidAppHash"]);

function loadMetaConfig(env: EnvLike): MetaConfig {
    const token = env.META_WA_ACCESS_TOKEN?.trim() ?? "";
    const phoneNumberId = env.META_WA_PHONE_NUMBER_ID?.trim() ?? "";
    if (!token || !phoneNumberId) {
        throw new Error(
            "WHATSAPP_PROVIDER=meta needs META_WA_ACCESS_TOKEN and META_WA_PHONE_NUMBER_ID in .env",
        );
    }
    const enabledTemplates = new Set<string>(
        (env.META_WA_TEMPLATES ?? "login_otp,booking_confirmed")
            .split(",")
            .map((s: string) => s.trim())
            .filter((s: string) => s.length > 0),
    );
    return {
        token,
        phoneNumberId,
        enabledTemplates,
        language: env.META_WA_LANGUAGE?.trim() || "en",
        apiVersion: env.META_WA_API_VERSION?.trim() || "v23.0",
    };
}

/** True when WHATSAPP_PROVIDER=meta can actually send this template (it is listed in META_WA_TEMPLATES). */
export function metaTemplateEnabled(name: string, env: EnvLike = process.env as EnvLike): boolean {
    return (env.META_WA_TEMPLATES ?? "login_otp,booking_confirmed")
        .split(",")
        .map((s: string) => s.trim())
        .includes(name);
}

/** "+919876543210" / "9876543210" -> "919876543210" (Meta wants digits with country code). */
export function toMetaRecipient(phone: string): string {
    const digits = phone.replace(/\D/g, "");
    return digits.length === 10 ? `91${digits}` : digits;
}

function findCatalogEntry(event: string) {
    return MESSAGE_SERVICE_CATALOG.find((entry) =>
        (entry.events as string[]).includes(event),
    );
}

/** Builds the Cloud API `template` object for one notification. Exported for tests. */
export function buildMetaTemplate(
    event: string,
    data: Record<string, string>,
    language: string,
): { name: string; language: { code: string }; components: unknown[] } | null {
    const entry = findCatalogEntry(event);
    if (!entry) return null;

    const variables = entry.variables.filter((v) => !NON_TEMPLATE_VARIABLES.has(v));
    const components: unknown[] = [];

    if (variables.length > 0) {
        components.push({
            type: "body",
            parameters: variables.map((v) => ({ type: "text", text: String(data[v] ?? "-") })),
        });
    }

    if (entry.whatsappMetaCategory === "authentication") {
        // Meta authentication templates carry the code on their copy-code / one-tap button too.
        components.push({
            type: "button",
            sub_type: "url",
            index: "0",
            parameters: [{ type: "text", text: String(data.otp ?? "") }],
        });
    }

    return { name: entry.templateKey, language: { code: language }, components };
}

export class MetaWhatsAppProvider implements WhatsAppPort {
    private readonly config: MetaConfig;

    constructor(env: EnvLike = process.env as EnvLike) {
        this.config = loadMetaConfig(env);
    }

    async send(message: WhatsAppMessage): Promise<void> {
        const event = message.meta?.event ?? message.template;
        const data = message.meta?.eventData ?? message.data;
        const template = buildMetaTemplate(event, data, this.config.language);

        if (!template || !this.config.enabledTemplates.has(template.name)) {
            logger.info(
                { event, template: template?.name },
                "MetaWhatsAppProvider: no approved template for this event, skipped",
            );
            return;
        }

        const url = `https://graph.facebook.com/${this.config.apiVersion}/${this.config.phoneNumberId}/messages`;
        const res = await fetch(url, {
            method: "POST",
            headers: {
                Authorization: `Bearer ${this.config.token}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                messaging_product: "whatsapp",
                to: toMetaRecipient(message.to),
                type: "template",
                template,
            }),
        });

        const body = (await res.json().catch(() => ({}))) as {
            error?: { message?: string; code?: number; error_user_msg?: string };
            messages?: { id: string }[];
        };
        if (!res.ok || body.error) {
            const e = body.error ?? {};
            // Thrown so the delivery job is marked FAILED (and retried) with Meta's reason.
            throw new Error(
                `Meta WhatsApp ${template.name} failed: ${e.error_user_msg || e.message || res.statusText}` +
                    (e.code ? ` (code ${e.code})` : ""),
            );
        }

        logger.info(
            { event, template: template.name, waMessageId: body.messages?.[0]?.id },
            "MetaWhatsAppProvider: sent",
        );
    }
}
