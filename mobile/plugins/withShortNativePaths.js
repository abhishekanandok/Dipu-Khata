const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

const MARK = '// Short native build paths (Windows)';
const LIMIT = 'expo.android.cmakeObjectPathMax';

/**
 * Windows refuses file paths over 260 characters, and C++ build files of some packages go past that.
 * CMake shortens names to fit a limit, but Expo raises that limit to 1024: put it back under 260, and
 * build in a short folder on Windows so that there is room for the names.
 */
module.exports = (config) => {
  config = withGradleProperties(config, (mod) => {
    mod.modResults = mod.modResults.filter((item) => item.key !== LIMIT);
    mod.modResults.push({ type: 'property', key: LIMIT, value: '240' });
    return mod;
  });
  return withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(MARK)) {
      mod.modResults.contents += `
${MARK}
if (System.getProperty('os.name').startsWith('Windows')) {
    android.externalNativeBuild.cmake.buildStagingDirectory = new File(System.getenv('SystemDrive') + '/gbd')
}
`;
    }
    return mod;
  });
};
