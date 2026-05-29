import React from 'react'

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-blue-50 to-blue-100 p-4">
      <div className="w-full max-w-md">
        {/* Brand header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-14 h-14 bg-blue-600 rounded-2xl mb-3 shadow-lg">
            <svg className="h-7 w-7 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3.5S5.5 10.25 5.5 15a6.5 6.5 0 0013 0C18.5 10.25 12 3.5 12 3.5z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.25 15.25a2.75 2.75 0 002.75 2.75" />
            </svg>
          </div>
          <h1 className="text-2xl font-bold text-gray-900">WaterDrop</h1>
          <p className="text-sm text-gray-500 mt-1">Water Delivery Marketplace</p>
        </div>
        <div className="bg-white rounded-2xl shadow-xl p-8">
          {children}
        </div>
      </div>
    </div>
  )
}
