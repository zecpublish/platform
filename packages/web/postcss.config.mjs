import boardBabel from './board-babel.cjs'
/** @type {import('postcss-load-config').Config} */
const config = {
  plugins: {
    tailwindcss: {},
    'postcss-react-strict-dom': {
      include: ['components/board-ui/**/*.tsx'],
      babelConfig: boardBabel,
      useCSSLayers: false,
    },
  },
};

export default config;
