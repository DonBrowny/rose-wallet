/* global jest, Buffer */
// Worklets has no native part in Jest. Its mock stands in for it, as its testing guide recommends: Reanimated's
// web implementation (see jest-resolver.js) and Gesture Handler both call it.
jest.mock('react-native-worklets', () => require('react-native-worklets/lib/module/mock'))
require('react-native-reanimated').setUpTests()

// Mock Skeleton component to avoid Animated timer leaks in tests
jest.mock('@/components/ui/skeleton/skeleton', () => {
  const React = require('react')
  const { View } = require('react-native')
  function SkeletonMock({ width, height, borderRadius = 4, style }) {
    return React.createElement(View, {
      testID: 'skeleton',
      style: [{ width, height, borderRadius, backgroundColor: '#E8EEF3' }, style],
    })
  }
  SkeletonMock.displayName = 'Skeleton'
  return { Skeleton: SkeletonMock }
})

// Global mock for lottie-react-native to avoid native/animation internals in unit tests
jest.mock('lottie-react-native', () => {
  const React = require('react')
  const { View } = require('react-native')
  function LottieMock(props) {
    return React.createElement(View, { testID: 'lottie-view', ...props })
  }
  LottieMock.displayName = 'LottieMock'
  return LottieMock
})

// Mock @wrack/react-native-tour-guide to avoid ESM parsing issues in Jest
jest.mock('@wrack/react-native-tour-guide', () => {
  const React = require('react')
  const { View } = require('react-native')

  function TourGuideProvider({ children }) {
    return children
  }

  function TourGuideOverlay() {
    return null
  }

  function TourSpot(props) {
    return React.createElement(View, props, props.children)
  }

  function useTourGuide() {
    return {
      start: jest.fn(),
      stop: jest.fn(),
      isRunning: false,
      currentStep: null,
      goToStep: jest.fn(),
      next: jest.fn(),
      prev: jest.fn(),
    }
  }

  return {
    TourGuideProvider,
    TourGuideOverlay,
    TourSpot,
    useTourGuide,
  }
})

jest.mock('react-native-keyboard-controller', () => require('react-native-keyboard-controller/jest'))

// Mock react-native-quick-crypto to avoid native module errors in tests
jest.mock('react-native-quick-crypto', () => ({
  Buffer,
  randomBytes: jest.fn((size) => Buffer.alloc(size)),
  createHash: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn(() => Buffer.alloc(32)),
  })),
  createHmac: jest.fn(() => ({
    update: jest.fn().mockReturnThis(),
    digest: jest.fn(() => Buffer.alloc(32)),
  })),
  createCipheriv: jest.fn(),
  createDecipheriv: jest.fn(),
  pbkdf2: jest.fn(),
  pbkdf2Sync: jest.fn(() => Buffer.alloc(32)),
}))

// Mock zustand immer middleware to behave as a no-proxy mutate helper in tests
// It converts set(fn) where fn mutates a draft into a full state replacement
jest.mock('zustand/middleware/immer', () => ({
  __esModule: true,
  immer: (initializer) => (set, get, api) => {
    const deepClone = (value) => {
      if (Array.isArray(value)) return value.map(deepClone)
      if (value && typeof value === 'object') {
        const out = {}
        for (const key of Object.keys(value)) out[key] = deepClone(value[key])
        return out
      }
      return value
    }
    return initializer(
      (fnOrPartial, replace) => {
        if (typeof fnOrPartial === 'function') {
          const draft = deepClone(get())
          fnOrPartial(draft)
          set(draft, true)
          return
        }
        set(fnOrPartial, replace)
      },
      get,
      api
    )
  },
}))

// @gorhom/bottom-sheet: the library's own mock, with a BottomSheetModal that behaves like the real one
// where specs need it. Its content shows only between present() and dismiss(); present() then calls
// onChange(0); dismiss() calls onDismiss, as a swipe down or a dismiss does in the app; it draws the handle, background and
// backdrop components it is given. useBottomSheetInternal(true) is null outside a sheet, as in the
// library, and BottomSheetTextInput is a TextInput named after the library's. Each
// BottomSheetModalProvider has its own hostName, read with useBottomSheetModalInternal(true), which
// is null outside a provider.
// Testing Library sees only host elements, so two things are added for specs: mountedBottomSheetModals()
// (read with jest.requireMock) lists the mounted BottomSheetModals, to read their props or call
// dismiss(); and BottomSheetTextInput passes testOnly_bottomSheetTextInput to its TextInput, which
// tells it from a plain one.
jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react')
  const { TextInput } = require('react-native')
  const libraryMock = require('@gorhom/bottom-sheet/mock')

  const SheetContext = React.createContext(null)
  const ModalHostContext = React.createContext(null)
  let lastHostId = 0
  const sharedValue = { value: 0, get: () => 0, set: () => {} }
  const variables = { animatedIndex: sharedValue, animatedPosition: sharedValue }
  const internal = { animatedKeyboardState: sharedValue, textInputNodesRef: { current: new Set() } }

  const mountedModals = new Set()

  class BottomSheetModal extends React.Component {
    state = { presented: false }

    componentDidMount() {
      mountedModals.add(this)
    }

    componentWillUnmount() {
      mountedModals.delete(this)
    }

    // Once shown, the sheet reports that it reached its first snap point, as onChange does in the
    // library when the slide up ends.
    present() {
      this.setState({ presented: true }, () => this.props.onChange?.(0, 0, 0))
    }

    dismiss() {
      if (!this.state.presented) return
      this.setState({ presented: false })
      this.props.onDismiss?.()
    }

    close() {
      this.dismiss()
    }

    forceClose() {
      this.dismiss()
    }

    snapToIndex() {}
    snapToPosition() {}
    expand() {}
    collapse() {}

    render() {
      if (!this.state.presented) return null
      const { backdropComponent, handleComponent, backgroundComponent, children } = this.props
      const part = (Component) => (Component ? React.createElement(Component, { ...variables, style: {} }) : null)
      return React.createElement(
        SheetContext.Provider,
        { value: internal },
        part(backdropComponent),
        part(backgroundComponent),
        part(handleComponent),
        children
      )
    }
  }

  const BottomSheetTextInput = React.forwardRef((props, ref) =>
    React.createElement(TextInput, { ...props, testOnly_bottomSheetTextInput: true, ref })
  )
  BottomSheetTextInput.displayName = 'BottomSheetTextInput'

  function useBottomSheetInternal(unsafe) {
    const context = React.useContext(SheetContext)
    if (!context && unsafe !== true) throw new Error("'useBottomSheetInternal' cannot be used out of the BottomSheet!")
    return context
  }

  function BottomSheetModalProvider({ children }) {
    const [value] = React.useState(() => {
      lastHostId += 1
      return { hostName: `bottom-sheet-portal-${lastHostId}` }
    })
    return React.createElement(ModalHostContext.Provider, { value }, children)
  }

  function useBottomSheetModalInternal(unsafe) {
    const context = React.useContext(ModalHostContext)
    if (!context && unsafe !== true) throw new Error("'BottomSheetModalInternalContext' cannot be null!")
    return context
  }

  return {
    ...libraryMock,
    BottomSheetModal,
    BottomSheetModalProvider,
    BottomSheetTextInput,
    useBottomSheetInternal,
    useBottomSheetModalInternal,
    mountedBottomSheetModals: () => [...mountedModals],
  }
})
