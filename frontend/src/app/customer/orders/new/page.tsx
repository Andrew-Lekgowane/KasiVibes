import { redirect } from 'next/navigation'

export default function NewOrderPage(): never {
  redirect('/customer/dashboard')
}
