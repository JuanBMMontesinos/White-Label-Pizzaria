const tokens = require('./tokens.json');
const tailwindPreset = require('./tailwind.preset.js');

module.exports = {
  tokens,
  tailwindPreset,
  colors: tokens.color,
  typography: tokens.typography,
  borderRadius: tokens.borderRadius,
  spacing: tokens.spacing,
  boxShadow: tokens.boxShadow,
  components: tokens.components,
};
