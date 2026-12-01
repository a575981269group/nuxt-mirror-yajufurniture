// Nuxt 3 rebuild of https://www.yajufurniture.com/ — mirrored markup, stylesheets and assets.
export default defineNuxtConfig({
  ssr: true,
  devtools: { enabled: false },
  nitro: { preset: 'node-server' },
  app: {
    head: {
      title: "Furniture Manufacturer & B2B Supplier in China | YAJU",
      htmlAttrs: { lang: 'en' },
      bodyAttrs: {},
      link: [
    { rel: 'stylesheet', href: '/yajufurniture/assets/0001-main.min.css' },
    { rel: 'stylesheet', href: '/yajufurniture/assets/0002-site.r2.css' },
    { rel: 'stylesheet', href: '/yajufurniture/assets/inline-1.css' },
      ],
    },
  },
})
