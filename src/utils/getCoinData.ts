import toast from 'react-hot-toast'
import { gecko } from '@/lib/gecko'

export const getCoinData = (id: string | undefined) =>
  gecko<any>(`/coins/${id}?localization=false&tickers=false&community_data=false&developer_data=false`)
    .then((answer) => answer.data)
    .catch((error: Error) => { toast.error(`${error.message}. Try again in a minute.`) })
