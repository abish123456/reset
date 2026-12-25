const { withAppBuildGradle } = require('expo/config-plugins');

/**
 * Signs release builds with your own key when it is on this computer. The key and its password live
 * outside the project, in the .reset-signing folder of your user folder (see docs/signing.md).
 * Without it the build still works, signed with the shared test key, and says so.
 */
const MARK = '// RE:SET release signing';
const BLOCK = `
${MARK}
def resetSigning = new File(System.getenv("RESET_SIGNING") ?: "\${System.getProperty('user.home')}/.reset-signing/signing.properties")
if (resetSigning.exists()) {
    def key = new Properties()
    resetSigning.withInputStream { key.load(it) }
    android {
        signingConfigs {
            resetRelease {
                storeFile new File(resetSigning.parentFile, key.getProperty("storeFile"))
                storePassword key.getProperty("password")
                keyAlias key.getProperty("keyAlias")
                keyPassword key.getProperty("password")
            }
        }
        buildTypes {
            release { signingConfig signingConfigs.resetRelease }
        }
    }
} else {
    logger.warn("RE:SET: no signing key found, so this release build uses the shared test key. Do not hand it out.")
}
`;

module.exports = (config) =>
  withAppBuildGradle(config, (mod) => {
    if (!mod.modResults.contents.includes(MARK)) mod.modResults.contents += BLOCK;
    return mod;
  });
