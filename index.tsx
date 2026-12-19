import { ChatBarButton, ChatBarButtonFactory } from "@api/ChatButtons";
import { addMessagePreSendListener, removeMessagePreSendListener } from "@api/MessageEvents";
import { definePluginSettings } from "@api/Settings";
import { ChannelStore, Menu } from "@webpack/common";
import type { NavContextMenuPatchCallback } from "@api/ContextMenu";
import definePlugin, { OptionType, type IconComponent } from "@utils/types";
import type { MessageSendListener } from "@api/MessageEvents";

const settings = definePluginSettings({
    enabled: { type: OptionType.BOOLEAN, description: "Enable Homestuck quirks", default: true },
    guildIds: { type: OptionType.STRING, description: "Server IDs where Homestuck is enabled (one per line)", default: "", multiline: true },
    selectedPreset: {
        type: OptionType.SELECT,
        description: "Built-in preset",
        onChange(value: string) { applyPreset(value); },
        options: [
            { label: "Custom", value: "custom", default: true },
            { label: "Karkat (CAPS)", value: "karkat" },
            { label: "Terezi", value: "terezi" },
            { label: "Sollux", value: "sollux" },
            { label: "Gamzee", value: "gamzee" },
            { label: "Nepeta", value: "nepeta" },
            { label: "Equius", value: "equius" },
            { label: "Tavros", value: "tavros" },
            { label: "Eridan", value: "eridan" },
            { label: "Vriska", value: "vriska" }
        ]
    },
    savedPresetsJson: { type: OptionType.STRING, description: "Saved custom presets JSON", default: "[]", multiline: true },
    prefix: { type: OptionType.STRING, description: "Prefix", default: "" },
    suffix: { type: OptionType.STRING, description: "Suffix", default: "" },
    caseStyle: {
        type: OptionType.SELECT,
        description: "Letter-case transformation",
        options: [
            { label: "Off", value: "off", default: true },
            { label: "lowercase", value: "lower" },
            { label: "UPPERCASE", value: "upper" },
            { label: "aLtErNaTiNg", value: "alternating" }
        ]
    },
    replacements: { type: OptionType.STRING, description: "find => replace rules, one per line", default: "", multiline: true },
    preserveUrls: { type: OptionType.BOOLEAN, description: "Leave URLs unchanged", default: true },
    preservePunctuation: { type: OptionType.BOOLEAN, description: "Leave punctuation segments unchanged", default: false },
    skipUploads: { type: OptionType.BOOLEAN, description: "Skip messages containing uploads", default: true }
});

function getAllowedGuildIds(): Set<string> {
    return new Set(settings.store.guildIds.split(/[\s,]+/).map(id => id.trim()).filter(id => /^\d{17,20}$/.test(id)));
}

function toggleCurrentGuild(guildId: string): boolean {
    const ids = getAllowedGuildIds();
    ids.has(guildId) ? ids.delete(guildId) : ids.add(guildId);
    settings.store.guildIds = [...ids].join("\n");
    return ids.has(guildId);
}

function applyPreset(name: string) {
    const presets: Record<string, { prefix: string; suffix: string; caseStyle: "off" | "lower" | "upper" | "alternating"; replacements: string }> = {
        karkat: { prefix: "", suffix: "", caseStyle: "upper", replacements: "" },
        terezi: { prefix: "", suffix: "", caseStyle: "upper", replacements: "a => 4\ni => 1\ns => 5\ne => 3" },
        sollux: { prefix: "", suffix: "", caseStyle: "lower", replacements: "s => 2\ni => ii" },
        gamzee: { prefix: "", suffix: " :o)", caseStyle: "lower", replacements: "" },
        nepeta: { prefix: ":33 < ", suffix: "", caseStyle: "lower", replacements: "per => pur\nperfect => purfect" },
        equius: { prefix: "D --> ", suffix: "", caseStyle: "lower", replacements: "x => %" },
        tavros: { prefix: "", suffix: "", caseStyle: "alternating", replacements: "" },
        eridan: { prefix: "", suffix: "", caseStyle: "lower", replacements: "w => ww\nv => vv" },
        vriska: { prefix: "", suffix: "", caseStyle: "off", replacements: "b => 8" }
    };
    const preset = presets[name];
    if (!preset) return;
    settings.store.prefix = preset.prefix;
    settings.store.suffix = preset.suffix;
    settings.store.caseStyle = preset.caseStyle;
    settings.store.replacements = preset.replacements;
}

function applyCaseStyle(text: string): string {
    switch (settings.store.caseStyle) {
        case "lower": return text.toLowerCase();
        case "upper": return text.toUpperCase();
        case "alternating": {
            let uppercase = false;
            return [...text].map(char => {
                if (!/[a-z]/i.test(char)) return char;
                uppercase = !uppercase;
                return uppercase ? char.toUpperCase() : char.toLowerCase();
            }).join("");
        }
        default: return text;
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
    if (settings.store.preservePunctuation) {
        return text.split(/([^a-zA-Z0-9]+|[a-zA-Z0-9]+)/g).map((part, index) => index % 2 === 0 ? part : applyReplacements(applyCaseStyle(part))).join("");
    }
    return applyReplacements(applyCaseStyle(text));
}

function transformMessage(text: string): string {
    let content = text;
    if (settings.store.preserveUrls) {
        const segments = text.split(/((?:https?:\/\/|www\.|mailto:)[^\s<>]+)/gi);
        if (!segments.some((segment, index) => index % 2 === 0 && segment.trim().length > 0)) return text;
        content = segments.map((segment, index) => index % 2 === 1 ? segment : applyQuirks(segment)).join("");
    } else content = applyQuirks(text);
    return `${settings.store.prefix}${content}${settings.store.suffix}`;
}

const onBeforeSend: MessageSendListener = (channelId, message, options, props) => {
    if (!settings.store.enabled) return;
    const guildId = ChannelStore.getChannel(channelId)?.guild_id;
    if (!guildId || !getAllowedGuildIds().has(guildId) || !message.content) return;
    if (settings.store.skipUploads && (props.hasAttachments || options.attachmentsToUpload?.length)) return;
    message.content = transformMessage(message.content);
};

const HomestuckIcon: IconComponent = ({ height = 20, width = 20, className }) => (
    <svg width={width} height={height} viewBox="0 0 24 24" className={className}><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm1 5v6h4v2h-6V7h2Z" /></svg>
);

const HomestuckChatButton: ChatBarButtonFactory = ({ isMainChat, channel }) => {
    if (!isMainChat || !channel?.guild_id) return null;
    const guildId = channel.guild_id;
    const enabled = getAllowedGuildIds().has(guildId);
    return <ChatBarButton tooltip={enabled ? "Turn Homestuck quirks off in this server" : "Turn Homestuck quirks on in this server"} onClick={() => toggleCurrentGuild(guildId)}><HomestuckIcon /></ChatBarButton>;
};

const GuildContextMenu: NavContextMenuPatchCallback = (children, { guild }) => {
    if (!guild) return;
    const enabled = getAllowedGuildIds().has(guild.id);
    children.push(
        <Menu.MenuGroup>
            <Menu.MenuCheckboxItem
                id="homestuck-toggle"
                label="Homestuck Quirks"
                checked={enabled}
                action={() => toggleCurrentGuild(guild.id)}
            />
        </Menu.MenuGroup>
    );
};

const GroupDMContextMenu: NavContextMenuPatchCallback = (children, { channel }) => {
    if (!channel?.guild_id) return;
    const enabled = getAllowedGuildIds().has(channel.guild_id);
    children.push(
        <Menu.MenuGroup>
            <Menu.MenuCheckboxItem
                id="homestuck-toggle"
                label="Homestuck Quirks"
                checked={enabled}
                action={() => toggleCurrentGuild(channel.guild_id)}
            />
        </Menu.MenuGroup>
    );
};

export default definePlugin({
    name: "HomestuckQuirks",
    description: "Configurable Homestuck typing quirks with presets and a server chat toggle.",
    authors: [{ name: "Local user", id: 0n }],
    settings,
    chatBarButton: { icon: HomestuckIcon, render: HomestuckChatButton },
    contextMenus: {
        "guild-context": GuildContextMenu,
        "gdm-context": GroupDMContextMenu
    },
    start() { addMessagePreSendListener(onBeforeSend); },
    stop() { removeMessagePreSendListener(onBeforeSend); }
});
