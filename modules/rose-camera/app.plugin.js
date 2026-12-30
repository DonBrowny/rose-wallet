const { AndroidConfig } = require('expo/config-plugins')

/**
 * Has Android's manifest merger leave the camera permission out of the app, in every build, whichever library asks for
 * it. The phone's camera app takes the photo, so Rose needs none, and an app that declares it without having it may not
 * even ask the camera app (MediaStore.ACTION_IMAGE_CAPTURE).
 *
 * @param {import('expo/config').ExpoConfig} config
 */
function withoutCameraPermission(config) {
  return AndroidConfig.Permissions.withBlockedPermissions(config, 'android.permission.CAMERA')
}

module.exports = withoutCameraPermission
