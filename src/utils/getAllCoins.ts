import toast from 'react-hot-toast'
import { gecko } from '@/lib/gecko'
import { MARKETS } from '@/lib/market'

export const getAllCoins = () =>
  gecko<any>(MARKETS)
    .then((answer) => answer.data)
    .catch((error: Error) => { toast.error(`${error.message}. Try again in a minute.`) })
