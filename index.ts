import { addMessagePreSendListener, removeMessagePreSendListener } from "@api/MessageEvents";
import { definePluginSettings } from "@api/Settings";
import { ChannelStore } from "@webpack/common";
import definePlugin, { OptionType } from "@utils/types";
import type { MessageSendListener } from "@api/MessageEvents";

const settings = definePluginSettings({
    guildIds: {
        type: OptionType.STRING,
        description: "Server IDs where quirks are enabled (one ID per line). Empty means disabled everywhere.",
        default: "",
        multiline: true,
        placeholder: "123456789012345678\n234567890123456789"
    },
    prefix: {
        type: OptionType.STRING,
        description: "Text to add to the beginning of each message.",
        default: "",
        placeholder: ""
    },
    suffix: {
        type: OptionType.STRING,
        description: "Text to add to the end of each message.",
        default: "",
        placeholder: ""
    },
    caseStyle: {
        type: OptionType.SELECT,
        description: "Optional letter-case style to apply before replacements.",
        options: [
            { label: "Off", value: "off", default: true },
            { label: "lowercase", value: "lower" },
            { label: "UPPERCASE", value: "upper" },
            { label: "aLtErNaTiNg", value: "alternating" }
        ]
    },
    replacements: {
        type: OptionType.STRING,
        description: "Literal find/replace rules, one per line, written as find => replace (for example: s => 2).",
        default: "",
        multiline: true,
        placeholder: "s => 2\nyou => u"
    }
});

function getAllowedGuildIds(): Set<string> {
    return new Set(
        settings.store.guildIds
            .split(/[\s,]+/)
            .map(id => id.trim())
            .filter(id => /^\d{17,20}$/.test(id))
    );
}

function applyCaseStyle(text: string): string {
    switch (settings.store.caseStyle) {
        case "lower":
            return text.toLowerCase();
        case "upper":
            return text.toUpperCase();
        case "alternating": {
            let uppercase = false;
            return [...text].map(char => {
                if (!/[a-z]/i.test(char)) return char;
                uppercase = !uppercase;
                return uppercase ? char.toUpperCase() : char.toLowerCase();
            }).join("");
        }
        default:
            return text;
    }
}

function applyReplacements(text: string): string {
    for (const line of settings.store.replacements.split("\n")) {
        const separator = line.indexOf("=>");
        if (separator < 0) continue;

        const find = line.slice(0, separator).trim();
        const replace = line.slice(separator + 2).trim();
        if (find) text = text.split(find).join(replace);
    }
    return text;
}

function applyQuirks(text: string): string {
    return applyReplacements(applyCaseStyle(text));
}

function transformMessage(text: string): string {
    // Keep URL tokens byte-for-byte unchanged; only transform surrounding prose.
    const segments = text.split(/((?:https?:\/\/|www\.|mailto:)[^\s<>]+)/gi);
    const hasProse = segments.some((segment, index) => index % 2 === 0 && segment.trim().length > 0);
    if (!hasProse) return text;

    const content = segments.map((segment, index) => index % 2 === 1 ? segment : applyQuirks(segment)).join("");
    return `${settings.store.prefix}${content}${settings.store.suffix}`;
}

const onBeforeSend: MessageSendListener = (channelId, message, options, props) => {
    const guildId = ChannelStore.getChannel(channelId)?.guild_id;
    if (!guildId || !getAllowedGuildIds().has(guildId) || !message.content) return;
    if (props.hasAttachments || options.attachmentsToUpload?.length) return;

    message.content = transformMessage(message.content);
};

export default definePlugin({
    name: "HomestuckQuirks",
    description: "Apply configurable typing quirks to your own messages in selected servers.",
    authors: [{ name: "Local user", id: 0n }],
    settings,

    start() {
        addMessagePreSendListener(onBeforeSend);
    },

    stop() {
        removeMessagePreSendListener(onBeforeSend);
    }
});
