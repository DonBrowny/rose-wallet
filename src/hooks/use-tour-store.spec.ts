import { endTour, hideTip, showTip, useTourStore } from './use-tour-store'

const tip = () => useTourStore.getState().tip

describe('the tour store', () => {
  it('shows one tip at a time, until the tour ends', () => {
    expect(tip()).toBeNull()
    showTip('formats')
    expect(tip()).toBe('formats')
    showTip('add')
    expect(tip()).toBe('add')
    endTour()
    expect(tip()).toBeNull()
  })

  it('hides one tip and leaves another', () => {
    showTip('add')
    hideTip('formats')
    expect(tip()).toBe('add')
    hideTip('add')
    expect(tip()).toBeNull()
  })
})
