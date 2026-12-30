/** What to try when two devices can't reach each other. A web page can't see or change these settings itself. */
export function ConnectionTips() {
  return (
    <ul className="mt-2 max-w-[620px] list-disc space-y-1.5 pl-5 text-[14px] leading-relaxed">
      <li><span className="font-semibold">Use the same Wi-Fi.</span> Mobile data, office and school networks often block the connection.</li>
      <li>
        <span className="font-semibold">On Android, let your browser find nearby devices.</span>{' '}
        Open the phone’s Settings, then Apps, your browser (such as Chrome), Permissions, Nearby devices, and choose Allow.
        Do this on the host’s phone too, then try again.
      </li>
    </ul>
  )
}
