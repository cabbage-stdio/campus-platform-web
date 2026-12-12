import request from '@/utils/request'

export function getOrderStatistics(query) {
  return request({ url: '/campus/statistics/orders', method: 'get', params: query, silent: true })
}

export function getBookingStatistics(query) {
  return request({ url: '/campus/statistics/bookings', method: 'get', params: query, silent: true })
}
