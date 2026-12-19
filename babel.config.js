module.exports = function (api) {
  api.cache(true)
  return {
    presets: ['babel-preset-expo'],
    plugins: [
      ['inline-import', { extensions: ['.sql'] }],
      // Unistyles works through Metro (metro.config.js), not a Babel plugin. Keep the worklets plugin last.
      'react-native-worklets/plugin',
    ],
  }
}
