module.exports = function (api) {
  const isTest = api.env('test');
  api.cache.using(() => process.env.NODE_ENV);
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      // Metro enables the React Compiler (app.json → experiments.reactCompiler) but Jest's
      // Babel caller does not, so tests would run different code than the app. Run it in tests too.
      ...(isTest ? ['babel-plugin-react-compiler'] : []),
      // Drizzle migrations import .sql files as strings.
      ['inline-import', { extensions: ['.sql'] }],
    ],
  };
};
