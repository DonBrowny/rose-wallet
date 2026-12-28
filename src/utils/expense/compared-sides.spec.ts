import { SAME_AS_DELETED, SAME_AS_SMS, SAME_AS_TYPED } from '@/gallery/sample-same-expense'
import { comparedSides } from './compared-sides'

it('names where the new spend is from, and tells its time', () => {
  expect(comparedSides('This screenshot', SAME_AS_TYPED)[0]).toEqual({
    title: 'This screenshot',
    merchant: 'SUNRISE DAIRY',
    amount: '₹200',
    date: '3 Mar, 5:42 PM',
  })
})

it('tells the time of the recorded one only when it has one', () => {
  expect(comparedSides('This SMS', SAME_AS_TYPED)[1].date).toBe('3 Mar')
  expect(comparedSides('This SMS', SAME_AS_SMS)[1].date).toBe('3 Mar, 9:05 AM')
})

it('says when the recorded one was deleted', () => {
  expect(comparedSides('This SMS', SAME_AS_TYPED)[1].title).toBe('In Rose')
  expect(comparedSides('This SMS', SAME_AS_DELETED)[1].title).toBe('Deleted in Rose')
})
