import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PlanCheck",
    short_name: "PlanCheck",
    start_url: "/plancheck",
    display: "standalone",
    background_color: "#191918",
    theme_color: "#191918",
    icons: [192, 512].map(size => ({
      src: `/brand/icon-${size}.png`,
      sizes: `${size}x${size}`,
      type: "image/png",
    })),
  };
}
