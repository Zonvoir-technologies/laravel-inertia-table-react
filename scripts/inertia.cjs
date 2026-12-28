// Inertia 2 declares its CommonJS .js file as ESM. Import the adapter's ESM
// entry on first use so both entry points share the application's router.
const loadRouter = () => import('@inertiajs/react').then(adapter => adapter.router);

/* global exports */
exports.router = {
  visit(url, options) {
    void loadRouter().then(router => router.visit(url, options), error => {
      options?.onError?.({ adapter: error.message });
      options?.onFinish?.();
    });
  },
  replace(options) {
    void loadRouter().then(router => router.replace(options), () => options.onFinish?.());
  },
};
