import { scaleBox } from './scale-box'

const PHONE = { width: 1440, height: 3200 }
const STORED = { width: 1080, height: 2400 }

it('leaves a box as it is in a copy of the same size', () => {
  const box = { x: 30, y: 84, width: 1020, height: 470 }
  expect(scaleBox(box, STORED, STORED)).toEqual(box)
})

it('covers the same place in a smaller copy', () => {
  expect(scaleBox({ x: 400, y: 800, width: 200, height: 40 }, PHONE, STORED)).toEqual({
    x: 300,
    y: 600,
    width: 150,
    height: 30,
  })
})

it('rounds outwards, so that no letter is cut', () => {
  expect(scaleBox({ x: 401, y: 801, width: 201, height: 41 }, PHONE, STORED)).toEqual({
    x: 300,
    y: 600,
    width: 152,
    height: 32,
  })
})

it('stays inside the copy', () => {
  expect(scaleBox({ x: -8, y: 3100, width: 1500, height: 200 }, PHONE, STORED)).toEqual({
    x: 0,
    y: 2325,
    width: 1080,
    height: 75,
  })
})
