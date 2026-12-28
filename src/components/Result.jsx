export default function Result({ result }) {
  const canShare = navigator.canShare?.({ files: [result.file] })
  return (
    <div className="result">
      <p>🎉 Your video is ready</p>
      <video src={result.mp4Url} controls playsInline loop />
      {canShare && (
        <button className="primary" onClick={() => navigator.share({ files: [result.file] }).catch(() => {})}>
          Share / Save to phone
        </button>
      )}
      <div className="downloads">
        <a className="secondary" href={result.mp4Url} download={`${result.name}.mp4`}>Download MP4</a>
        <a className="secondary" href={result.zipUrl} download={`${result.name}_video.zip`}>Download ZIP</a>
      </div>
    </div>
  )
}
