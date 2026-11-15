import React from 'react'
import Link from 'next/link'

const subTabIcons = {
  client: 'bi-terminal',
  update: 'bi-arrow-repeat',
}

export default function ModernSubTabs({ tabs, active, onChange }) {
  const activeTab = tabs.find((tab) => tab.key === active) || tabs[0]

  return (
    <div className="reference-subtabs">
      <nav className="reference-subtabs__nav" aria-label="Windows log sections">
        {tabs.map((tab) => {
          const isActive = active === tab.key
          const className = `reference-subtab${isActive ? ' is-active' : ''}`
          if (tab.href) {
            return (
              <Link
                key={tab.key}
                href={tab.href}
                className={className}
                aria-current={isActive ? 'page' : undefined}
              >
                <i className={`bi ${subTabIcons[tab.key] || 'bi-circle'}`} aria-hidden="true"></i>
                <span>{tab.label}</span>
              </Link>
            )
          }
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => onChange?.(tab.key)}
              className={className}
              aria-current={isActive ? 'page' : undefined}
            >
              <i className={`bi ${subTabIcons[tab.key] || 'bi-circle'}`} aria-hidden="true"></i>
              <span>{tab.label}</span>
            </button>
          )
        })}
      </nav>
      <div className="reference-subtabs__content">
        {activeTab?.content}
      </div>
    </div>
  )
}
