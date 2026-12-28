/// <reference types="vite/client" />
import mantineChartsCss from "@mantine/charts/styles.css?url";
import { ColorSchemeScript, createTheme, mantineHtmlProps, MantineProvider } from "@mantine/core";
import mantineCss from "@mantine/core/styles.css?url";
import mantineNotificationsCss from "@mantine/notifications/styles.css?url";
import { createRootRoute, HeadContent, Outlet, Scripts } from "@tanstack/react-router";
import { TanStackRouterDevtools } from "@tanstack/react-router-devtools";
import globalCss from "~/global.css?url";
import { LazyNotifications } from "~/shared/LazyNotifications/LazyNotifications";

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { title: "Budgeteer" },
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      // Mantine green.6, matching the icon background in public/icon.svg and public/manifest.webmanifest
      { name: "theme-color", content: "#40c057" },
    ],
    links: [
      { rel: "icon", href: "/icon.svg", type: "image/svg+xml" },
      { rel: "apple-touch-icon", href: "/icon-512.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: mantineCss },
      { rel: "stylesheet", href: mantineChartsCss },
      { rel: "stylesheet", href: mantineNotificationsCss },
      { rel: "stylesheet", href: globalCss },
    ],
  }),
  component: RootComponent,
});

const theme = createTheme({
  components: {
    Card: {
      defaultProps: {
        padding: "lg",
        radius: "md",
        withBorder: true,
      },
    },
    Drawer: {
      styles: {
        title: {
          fontSize: "var(--mantine-h2-font-size)",
          fontWeight: "var(--mantine-h2-font-weight)",
          lineHeight: "var(--mantine-h2-line-height)",
        },
      },
    },
    Modal: {
      defaultProps: {
        size: "md",
        centered: true,
        closeOnClickOutside: false,
      },
    },
    NavLink: {
      defaultProps: {
        childrenOffset: "md",
      },
    },
    InputWrapper: {
      defaultProps: {
        size: "md",
      },
    },
    Checkbox: {
      defaultProps: {
        size: "md",
      },
    },
    Switch: {
      defaultProps: {
        size: "md",
      },
    },
  },
});

function RootComponent() {
  return (
    <html lang="en" {...mantineHtmlProps}>
      <head>
        <ColorSchemeScript defaultColorScheme="auto" />
        <HeadContent />
      </head>
      <body>
        <MantineProvider theme={theme} defaultColorScheme="auto">
          <LazyNotifications />
          <Outlet />
        </MantineProvider>
        <TanStackRouterDevtools position="bottom-right" />
        <Scripts />
      </body>
    </html>
  );
}
