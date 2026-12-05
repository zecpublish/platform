module.exports = {
  babelrc: false,
  configFile: false,
  parserOpts: { plugins: ['jsx', 'typescript'] },
  presets: [['react-strict-dom/babel-preset', { platform: 'web', dev: false, debug: false }]],
}
