import { cropInImage, markInCrop, placeInCrop } from './place-in-crop'

const IMAGE = { width: 1080, height: 2400 }
const CROP = { x: 100, y: 200, width: 800, height: 400 }

describe('cropInImage', () => {
  it('keeps a crop that lies in the image', () => {
    expect(cropInImage(IMAGE, CROP)).toEqual(CROP)
  })

  it('cuts what lies outside the image', () => {
    expect(cropInImage(IMAGE, { x: -20, y: 2300, width: 2000, height: 400 })).toEqual({
      x: 0,
      y: 2300,
      width: 1080,
      height: 100,
    })
  })

  it.each([
    ['an empty crop', { x: 10, y: 10, width: 0, height: 0 }],
    ['one beside the image', { x: 1080, y: 0, width: 100, height: 100 }],
  ])('shows the whole image for %s', (_, crop) => {
    expect(cropInImage(IMAGE, crop)).toEqual({ x: 0, y: 0, width: 1080, height: 2400 })
  })
})

describe('placeInCrop', () => {
  it('gives the image its place, so that the crop fills the view', () => {
    expect(placeInCrop({ x: 0, y: 0, ...IMAGE }, CROP)).toEqual({
      left: '-12.5%',
      top: '-50%',
      width: '135%',
      height: '600%',
    })
  })
})

describe('markInCrop', () => {
  it('gives the place of a mark in percent of the crop', () => {
    expect(markInCrop({ x: 300, y: 300, width: 400, height: 40 }, CROP)).toEqual({
      left: '25%',
      top: '25%',
      width: '50%',
      height: '10%',
    })
  })

  it('cuts a mark at the edge of the crop', () => {
    expect(markInCrop({ x: 0, y: 500, width: 500, height: 400 }, CROP)).toEqual({
      left: '0%',
      top: '75%',
      width: '50%',
      height: '25%',
    })
  })

  it.each([
    ['a value that was not read', undefined],
    ['one outside the crop', { x: 100, y: 900, width: 50, height: 50 }],
    ['an empty box', { x: 200, y: 300, width: 0, height: 20 }],
  ])('gives none for %s', (_, mark) => {
    expect(markInCrop(mark, CROP)).toBeNull()
  })
})
