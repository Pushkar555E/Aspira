export default ({ mode }) => {
  const standalone = mode === "standalone";
  return {
    base: "./",
    build: {
      assetsInlineLimit: standalone ? 6000000 : 0,
      modulePreload: false,
      rollupOptions: { output: { inlineDynamicImports: standalone } },
    },
  };
};
