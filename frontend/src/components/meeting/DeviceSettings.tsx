import { useEffect, useState } from 'react'
import type { LocalAudioTrack, LocalVideoTrack } from 'livekit-client'
import { createLocalAudioTrack, createLocalVideoTrack } from 'livekit-client'
import Button from '@/components/Button'

interface DeviceOption {
  deviceId: string
  label: string
}

export default function DeviceSettings({
  audioTrack,
  videoTrack,
  onClose,
}: {
  audioTrack: LocalAudioTrack | null
  videoTrack: LocalVideoTrack | null
  onClose: () => void
}) {
  const [audioInputs, setAudioInputs] = useState<DeviceOption[]>([])
  const [videoInputs, setVideoInputs] = useState<DeviceOption[]>([])
  const [audioId, setAudioId] = useState('')
  const [videoId, setVideoId] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    const load = async () => {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices()
        const audio = devices.filter((d) => d.kind === 'audioinput').map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Microphone ${i + 1}` }))
        const video = devices.filter((d) => d.kind === 'videoinput').map((d, i) => ({ deviceId: d.deviceId, label: d.label || `Camera ${i + 1}` }))
        setAudioInputs(audio)
        setVideoInputs(video)
        if (audioTrack?.mediaStreamTrack?.getSettings().deviceId) setAudioId(audioTrack.mediaStreamTrack.getSettings().deviceId ?? '')
        if (videoTrack?.mediaStreamTrack?.getSettings().deviceId) setVideoId(videoTrack.mediaStreamTrack.getSettings().deviceId ?? '')
      } catch {
        // Ignore enumeration errors; device lists are best effort.
      }
    }
    void load()
  }, [audioTrack, videoTrack])

  const apply = async () => {
    setSaving(true)
    try {
      if (audioId && audioTrack) {
        const next = await createLocalAudioTrack({ deviceId: { exact: audioId } })
        await audioTrack.replaceTrack(next.mediaStreamTrack)
      }
      if (videoId && videoTrack) {
        const next = await createLocalVideoTrack({ deviceId: { exact: videoId } })
        await videoTrack.replaceTrack(next.mediaStreamTrack)
      }
      onClose()
    } catch {
      // Keep dialog open if switching fails.
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-5">
      <label className="block">
        <span className="veloris-label">Microphone</span>
        <select value={audioId} onChange={(e) => setAudioId(e.target.value)} className="veloris-input mt-2">
          {audioInputs.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="veloris-label">Camera</span>
        <select value={videoId} onChange={(e) => setVideoId(e.target.value)} className="veloris-input mt-2">
          {videoInputs.map((device) => <option key={device.deviceId} value={device.deviceId}>{device.label}</option>)}
        </select>
      </label>
      <div className="flex justify-end gap-3 pt-2">
        <Button variant="secondary" type="button" onClick={onClose}>Close</Button>
        <Button type="button" loading={saving} onClick={apply}>Apply</Button>
      </div>
    </div>
  )
}
