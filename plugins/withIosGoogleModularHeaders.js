const { withPodfile } = require("@expo/config-plugins");

const MODULAR_HEADER_PODS = `
  pod 'GoogleUtilities', :modular_headers => true
  pod 'RecaptchaInterop', :modular_headers => true
`;

/**
 * Google Sign-In / AppCheckCore need modular headers when using static libraries.
 */
function withIosGoogleModularHeaders(config) {
  return withPodfile(config, (config) => {
    let contents = config.modResults.contents;

    if (contents.includes("pod 'GoogleUtilities', :modular_headers => true")) {
      return config;
    }

    contents = contents.replace(
      /use_expo_modules!\n/,
      `use_expo_modules!\n${MODULAR_HEADER_PODS}`
    );

    config.modResults.contents = contents;
    return config;
  });
}

module.exports = withIosGoogleModularHeaders;
