export function Victory({ title }: { title: string }) {
  return (
    <div className="winBurst" role="status">
      <strong>♛　{title}</strong>
      {Array.from({ length: 27 }, (_, i) => (
        <i
          key={i}
          style={{
            left: ((i * 41) % 99) + '%',
            animationDelay: (i % 8) * 0.07 + 's',
            background: ['#fac75d', '#bce486', '#eff6ff', '#98d6ff'][i % 4],
          }}
        />
      ))}
    </div>
  )
}
