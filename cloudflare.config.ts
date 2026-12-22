export default {
  name: "benchquote",
  main: "dist/worker.mjs",
  compatibilityDate: "2026-12-22",
  observability: {
    enabled: true,
    traces: {
      enabled: true,
    },
  },
};
