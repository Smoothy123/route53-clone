import { applyTheme, type Theme } from "@cloudscape-design/components/theming";

/**
 * Cloudscape is the design system behind the AWS console. Its defaults are the "visual refresh"
 * look (blue pill buttons, large radii); the current Route 53 console uses near-black primary
 * buttons, 1px borders and tighter corners, so we retune the themeable tokens to match.
 */
const theme: Theme = {
  tokens: {
    fontFamilyBase: "var(--font-noto), 'Noto Sans', 'Open Sans', 'Helvetica Neue', Roboto, Arial, sans-serif",

    borderRadiusButton: "6px",
    borderRadiusContainer: "8px",
    borderRadiusInput: "6px",
    borderRadiusItem: "6px",
    borderRadiusDropdown: "6px",
    borderRadiusTiles: "6px",
    borderRadiusFlashbar: "8px",
    borderRadiusAlert: "8px",
    borderRadiusPopover: "6px",
    borderRadiusToken: "6px",
    borderRadiusBadge: "12px",
    borderRadiusTabsFocusRing: "6px",
    borderRadiusSideNavigationItem: "6px",
    borderWidthButton: "1px",

    colorBackgroundButtonPrimaryDefault: { light: "#0f141a", dark: "#f3f3f7" },
    colorBackgroundButtonPrimaryHover: { light: "#333843", dark: "#ffffff" },
    colorBackgroundButtonPrimaryActive: { light: "#000000", dark: "#dedee3" },
    colorTextButtonPrimaryDefault: { light: "#ffffff", dark: "#0f141a" },
    colorTextButtonPrimaryHover: { light: "#ffffff", dark: "#0f141a" },
    colorTextButtonPrimaryActive: { light: "#ffffff", dark: "#0f141a" },

    colorBackgroundButtonNormalDefault: { light: "#ffffff", dark: "#161d26" },
    colorBackgroundButtonNormalHover: { light: "#f3f3f7", dark: "#232b37" },
    colorBackgroundButtonNormalActive: { light: "#ebebf0", dark: "#333843" },
    colorBorderButtonNormalDefault: { light: "#8c8c94", dark: "#8c8c94" },
    colorBorderButtonNormalHover: { light: "#0f141a", dark: "#dedee3" },
    colorBorderButtonNormalActive: { light: "#0f141a", dark: "#ffffff" },
    colorTextButtonNormalDefault: { light: "#0f141a", dark: "#f3f3f7" },
    colorTextButtonNormalHover: { light: "#0f141a", dark: "#ffffff" },
    colorTextButtonNormalActive: { light: "#0f141a", dark: "#ffffff" },
    colorTextLinkButtonNormalDefault: { light: "#0f141a", dark: "#f3f3f7" },

    colorTextLinkDefault: { light: "#0f141a", dark: "#e8e8ec" },
    colorTextLinkHover: { light: "#006ce0", dark: "#42b4ff" },
    colorTextLinkInfoDefault: { light: "#006ce0", dark: "#42b4ff" },
    colorTextLinkInfoHover: { light: "#004a9e", dark: "#75cfff" },

    colorBackgroundLayoutMain: { light: "#fafafa", dark: "#0f141a" },
    colorBackgroundContainerContent: { light: "#ffffff", dark: "#0f141a" },
    colorBackgroundContainerHeader: { light: "#ffffff", dark: "#0f141a" },
    colorBackgroundLayoutPanelContent: { light: "#fafafa", dark: "#0f141a" },
    colorBackgroundLayoutToolbar: { light: "#fafafa", dark: "#0f141a" },
  },
};

let applied = false;

export function applyConsoleTheme() {
  if (applied || typeof window === "undefined") return;
  applyTheme({ theme });
  applied = true;
}
