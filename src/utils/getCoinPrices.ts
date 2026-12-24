import toast from 'react-hot-toast'
import { gecko } from '@/lib/gecko'

export const getCoinPrices = (id: string | undefined, days: number, type: string) =>
  gecko<any>(`/coins/${id}/market_chart?vs_currency=usd&days=${days}`)
    .then(({ data }) => (type === 'market_caps' ? data.market_caps : type === 'total_volumes' ? data.total_volumes : data.prices))
    .catch((error: Error) => { toast.error(`${error.message}. Try again in a minute.`) })
