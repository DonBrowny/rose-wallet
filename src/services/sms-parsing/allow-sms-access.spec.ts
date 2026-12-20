import { Linking, PermissionsAndroid, TurboModuleRegistry, type PermissionStatus, type TurboModule } from 'react-native'
import { allowSmsAccess } from './allow-sms-access'

const { GRANTED, DENIED, NEVER_ASK_AGAIN } = PermissionsAndroid.RESULTS

describe('allowSmsAccess', () => {
  it.each<[string, boolean, PermissionStatus, boolean, number]>([
    ['granted', false, GRANTED, true, 0],
    ['refused the first time', false, DENIED, false, 0],
    ['refused for good in this prompt', true, NEVER_ASK_AGAIN, false, 0],
    ['refused for good before, so no prompt shows', false, NEVER_ASK_AGAIN, false, 1],
  ])('%s', async (_, willPrompt, answer, granted, settingsOpened) => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockReset().mockResolvedValue()
    const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(answer)
    const module = { shouldShowRequestPermissionRationale: async () => willPrompt }
    jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue(module as TurboModule)

    expect(await allowSmsAccess()).toBe(granted)
    expect(request).toHaveBeenCalledWith('android.permission.READ_SMS')
    expect(openSettings).toHaveBeenCalledTimes(settingsOpened)
  })
})
