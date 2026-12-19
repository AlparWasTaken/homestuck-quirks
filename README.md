# Homestuck Quirks (Vencord user plugin)

A small custom plugin for Vesktop/Vencord.

This v1.2.0 release adds built-in character presets, per-server chat toggling, server right-click toggling, and group-DM right-click toggling. It transforms **your outgoing text messages** only in the server IDs you allow. It does not change DMs or other users' messages, leaves URL tokens untouched, and skips messages that include file uploads.

This archive includes both the plugin source and a **prebuilt Vencord `dist` bundle** at `prebuilt/dist`. The prebuilt bundle was built from Vencord commit `6955774` on 2026-12-18 for the Vesktop Flatpak setup used here (Vesktop 1.7.2). Custom Vencord builds are version-sensitive; if it fails after a Vesktop update or on another setup, build from source using the instructions below.

## Settings

- **Server IDs**: One Discord server (guild) ID per line. Commas also work. An empty list disables the plugin everywhere. You can copy an ID by enabling Developer Mode in Discord/Vesktop, then right-clicking the server icon and choosing **Copy Server ID**.
- **Prefix / Suffix**: Text added before or after each message.
- **Case style**: Off, lowercase, UPPERCASE, or alternating case.
- **Replacements**: Literal, case-sensitive replacements, one per line in `find => replace` format. Example:

  ```text
  s => 2
  you => u
  ```

Case style runs first, then replacement rules from top to bottom, then prefix and suffix are added. URL tokens (including links in mixed text) are kept unchanged; a message consisting only of links is left completely unchanged. Messages with file uploads are skipped entirely, including any accompanying text. To avoid surprises, start with one test server and simple rules. This edits the outgoing message before it is sent; it does not provide a separate preview.

## Use the prebuilt bundle on Vesktop Flatpak

The Flatpak app itself stays untouched. This uses the bundled custom Vencord build, so you do not need to install Git, Node.js, or pnpm.

1. Extract the archive somewhere stable, such as `~/homestuckQuirks`.
2. Give Vesktop Flatpak access to the extracted folder (adjust the path if you chose a different location):

   ```sh
   flatpak override --user --filesystem="$HOME/homestuckQuirks" dev.vencord.Vesktop
   ```

3. In Vesktop, open **Settings → Vesktop Settings → Open Developer Settings**. Set **Vencord Location** to the extracted `homestuckQuirks/prebuilt/dist` folder (for example, `/home/you/homestuckQuirks/prebuilt/dist`), then fully restart Vesktop.
4. Enable **HomestuckQuirks** in Vencord's Plugins settings and configure its settings. Add at least one valid server ID; with no IDs configured it remains inactive.

## Build from source on Vesktop Flatpak

Use this route if the prebuilt bundle is incompatible with your Vesktop version, or if you want to rebuild after editing the plugin. Vencord user plugins are included at build time; the Flatpak app itself stays untouched.

1. Install Git, Node.js, and pnpm on your system, then clone and prepare Vencord:

   ```sh
   git clone https://github.com/Vendicated/Vencord.git
   cd Vencord
   pnpm install --frozen-lockfile
   ```

2. Copy this plugin's `homestuckQuirks` folder into Vencord's `src/userplugins` directory. From the Vencord checkout, for example:

   ```sh
   mkdir -p src/userplugins
   cp -r "/path/to/homestuckQuirks" src/userplugins/
   ```

   The resulting entrypoint should be `src/userplugins/homestuckQuirks/index.ts`.

3. Build the desktop Vencord bundle:

   ```sh
   pnpm build
   ```

4. Allow the Vesktop Flatpak to read your Vencord checkout (replace the path if you cloned it elsewhere):

   ```sh
   flatpak override --user --filesystem="$HOME/Vencord" dev.vencord.Vesktop
   ```

5. In Vesktop, open **Settings → Vesktop Settings → Open Developer Settings**. Change **Vencord Location** to the `dist` folder inside your Vencord checkout (for example, `/home/you/Vencord/dist`). Fully quit and restart Vesktop.

6. Enable **HomestuckQuirks** in Vencord's Plugins settings, then configure its settings. Add at least one valid server ID; with no IDs configured it remains inactive.

To update the plugin, replace its folder in `src/userplugins` and run `pnpm build` again, then restart Vesktop. To return to the bundled Vencord, change **Vencord Location** back to its default in Vesktop's developer settings.
