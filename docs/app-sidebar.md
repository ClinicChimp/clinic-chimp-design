# Clinic Chimp app standard

[Open the Tasks and Analytics sidebars](../web/sidebar.html) in a browser after checkout. Change the clinic name, switch themes, select a page and open the twelve-app example. The examples use fictional data. Each product keeps its own navigation, permissions and routes.

## Clinic identity

<img src="../web/emoji/png/chimp.png" width="34" alt="Clinic Chimp"> &nbsp; **Riverbank Podiatry**

Use the [current closed-eye chimp with the gold smile](../web/emoji/webp/chimp.webp) across the suite. Keep its proportions inside a 34 px square. Put the signed-in clinic name alongside it in 16 px semibold Geist. The example name above is fictional.

## Navigation hierarchy

The desktop reference is rendered from the Tasks Sidebar and Analytics SidebarShell with sample data. Keep the real 16 px line icons for app navigation. In Tasks, keep the My tasks badge, list groups, right-aligned counts and 20 px list artwork. In Analytics, keep the manager or practitioner routes, tool icons, freshness status and sync action. Keep each product’s supporting controls above the footer. The preview simulates navigation locally. It cannot sign anyone out or change clinic data.

## Shared files

- Load [web/tokens.css](../web/tokens.css) followed by [web/app.css](../web/app.css). Put `data-cc-app` on the signed-in app root. Use `data-theme="dark"` there for the dark theme. Keep branded print and marketing styles separate. Bundle Geist with the app.
- The application layer follows Tasks and Analytics. Use a cool grey canvas, white surfaces, near-black primary actions, thin neutral dividers and teal selection. Use 24 px page titles, 17 px section titles, 14 px body text and 12 px secondary text. Align spacing to 4 px. Use 10 px rounding on controls and reserve shadows for floating surfaces.
- Copy [the React components and CSS modules](../web/components/) together. Analytics uses `packages/ui/src`. Tasks and Patient Comms use `components`. Clinical Assistant uses `clinical/components`.
- Copy the thirteen brand and app symbols listed in scripts/check-app-design.mjs from the [WebPs](../web/emoji/webp/) to the app’s public brand directory as `<id>-ink-accent-v1.webp`. The original chimp artwork stays unchanged. Change the URL version if their artwork changes.

## Layout

Use the `cc-sidebar` classes in web/app.css for new implementations. At desktop sizes, inset the 240 px panel by 12 px with a 14 px radius and a 1 px ring. Start the content at 264 px. Keep the 64 px header and the account footer visible. Only the middle navigation scrolls. At widths below 768 px, use a drawer up to 288 px or 85% of the viewport. Give the trigger an accessible name and return focus on close. Use touch targets at least 44 px high.

1. Pass the signed-in platform clinic name to `<ClinicBrand name={clinic.name} />`. The 34 px chimp is decorative. Set the name in Geist at 16 px, weight 600, with a 10 px gap. Allow two lines with the full name in the title. Missing names fall back to Clinic Chimp. Never use an example clinic, a patient's location or a literal placeholder.
2. Give the nav 12 px padding, 4 px row gaps, 14 px labels and 8 px row radii. Mark the active route with `aria-current="page"`, a teal tint and medium text. Keep app tools above the footer.
3. Place `<AppSwitcher current={{ id: 'tasks', label: 'Tasks' }} apps={apps} />` above the signed-in user. Supply only permitted destinations. One 36 px row opens a single-column popover directly above the trigger. Keep the page visible. Mark the current app with a check and a teal tint. Add search at eight apps and cap the panel at 428 px. Escape and outside clicks dismiss it. With no destinations the current row is static. Production Analytics always supplies an empty list and hides More apps. Keep the release gate in Analytics.
4. Keep the user, role and account controls below the current app. Preserve each product's sign-out action.

## Artwork and checks

[View all 240 symbols](../web/emoji/all-240.png) or [compare redraws](../web/emoji/before-and-after.png). [The manifest](../web/emoji/manifest.json) maps stable IDs to labels, categories, source dimensions and transparent PNG and lossless WebP files. Use contain sizing. Keep the charcoal contours and bright accents. Avoid recolouring or adding a white outline. Use a visible label for specialised clinical meanings and hide decorative images from screen readers.

Run `node scripts/check-app-design.mjs` to verify all files. Append a consuming app root and its component directory to check all four shared files and thirteen brand assets against the standard. For example, run `node scripts/check-app-design.mjs ../clinic-analytics packages/ui/src`. Run it against the clinical subdirectory for Clinical Assistant. Change the source here first and copy it to consuming apps in their own review branches.
