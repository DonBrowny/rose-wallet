import { readImageUrl } from './read-image-cli'

it('names the run in the link', () => {
  expect(readImageUrl('run-12')).toBe('rosewallet://dev/read-image?run=run-12')
})
