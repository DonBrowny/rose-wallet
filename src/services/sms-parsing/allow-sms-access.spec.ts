import { Linking, PermissionsAndroid, TurboModuleRegistry, type PermissionStatus, type TurboModule } from 'react-native'
import { allowSmsAccess, askSmsAccess } from './allow-sms-access'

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

describe('askSmsAccess', () => {
  beforeEach(() => {
    jest.restoreAllMocks()
  })

  it('asks nothing when access is allowed already', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(true)
    const request = jest.spyOn(PermissionsAndroid, 'request')

    expect(await askSmsAccess()).toBe(true)
    expect(request).not.toHaveBeenCalled()
  })

  it.each<[PermissionStatus, boolean]>([
    [GRANTED, true],
    [DENIED, false],
    [NEVER_ASK_AGAIN, false],
  ])('shows the prompt, and answers %s as %s, never opening the settings', async (answer, granted) => {
    jest.spyOn(PermissionsAndroid, 'check').mockResolvedValue(false)
    const request = jest.spyOn(PermissionsAndroid, 'request').mockResolvedValue(answer)
    const openSettings = jest.spyOn(Linking, 'openSettings').mockReset().mockResolvedValue()

    expect(await askSmsAccess()).toBe(granted)
    expect(request).toHaveBeenCalledWith('android.permission.READ_SMS')
    expect(openSettings).not.toHaveBeenCalled()
  })

  it('takes a failing prompt as no', async () => {
    jest.spyOn(PermissionsAndroid, 'check').mockRejectedValue(new Error('no activity'))

    expect(await askSmsAccess()).toBe(false)
  })
})
