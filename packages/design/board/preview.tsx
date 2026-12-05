import { boardIcon } from './figma-icon'
import { withNativeLayout } from './figma-layout'
import { Artboard, renderToLiveJSON } from 'react-figmaapp'
import { BoardPage, FeedTools } from '../../web/components/board-ui/board-page'
import { BoardDestination } from '../../web/components/board-ui/loom/BoardDestination'
import { BoardPicker } from '../../web/components/board-ui/loom/BoardPicker'
import { BoardChoices } from '../../web/components/board-ui/board-choices'
import { ComposerView, PaymentView, type EditorProps } from '../../web/components/board-ui/composer-view'
import { ThreadReplies } from '../../web/components/board-ui/thread-replies'
import { PostView } from '../../web/components/board-ui/post-view'
import { PendingPosts } from '../../web/components/board-ui/pending-posts'
import { PinBid } from '../../web/components/board-ui/pin-bid'
import { PollView } from '../../web/components/board-ui/poll-view'
import { html, css } from 'react-strict-dom'

export { paymentQrSvg } from '../../web/components/ui/qrcode/payment-qr'

const noop = () => {}
const question = 'When should we host the next Zcash meetup?'
const options = [{ number: 1, label: 'Friday evening', votes: 3 }, { number: 2, label: 'Saturday morning', votes: 1 }]
export const fixtureMemo = 'The next meetup is taking shape. Which evening works for you?'
const pollMemo = 'POLL::' + JSON.stringify({ q: question, o1: options[0].label, o2: options[1].label })
const editor: EditorProps = {
  title: 'Write a post', body: '', board: '', options: ['', ''], switchable: true, reply: false,
  poll: false, bytes: 0, price: '0.001', ready: false,
  copied: false, onMode: noop, onBody: noop, onBoard: noop, onOption: noop, onAddOption: noop,
  onReview: noop, onCopy: noop,
}
const previewStyle = css.create({ destination: { borderWidth: 1, borderStyle: 'solid', borderColor: '#376748', backgroundColor: '#060908' }, switcher: { fontFamily: 'var(--font-mono), Menlo, monospace' }, menu: { width: 176, marginTop: 4 } })

export default function preview(qrImage: string, receiver: string, uri: string) {
  const board = { ...editor, address: receiver, destination: <html.div style={previewStyle.destination}><BoardDestination loomIcon={boardIcon} value="General" /></html.div> }
  const toolbar = <FeedTools picker={<BoardPicker label="All boards" expandable={true} loomIcon={boardIcon} />} draft="" onDraft={noop} onSearch={noop} />
  const screen = { backgroundColor: '#000000', marginRight: 48 }
  return withNativeLayout(() => renderToLiveJSON(<>
    <Artboard id="poll-results" name="Memo board" style={{ ...screen, width: 720, height: 1384 }}>
      <BoardPage editor={<ComposerView {...board} price="0.125" bidControl={
        <PinBid enabled liking={false} minimum={10000000} suggested={10000000} postMinimum={100000} targetScore={0} value="0.125"
          amount={12500000} onToggle={noop} onEdit={noop} />
      } />} feed={<>
        {toolbar}
        <PendingPosts posts={[
          { txid: 'projector', board: 'meetups', block_height: null, body: 'I can bring the projector.' },
          { txid: 'agenda', board: null, block_height: null, body: 'The agenda is ready for Friday.' },
          { txid: 'venue', board: 'meetups', block_height: 607, body: 'We have the room until eight.' },
        ]} />
        <html.div><PostView name="Anonymous" date="2m" href="#" likes={2} replies={2} onLike={noop} onReply={noop} onShare={noop}>
          <PollView question={question} options={options} onSelect={noop} />
        </PostView>
        <ThreadReplies><PostView reply name="Anonymous" date="1m" href="#" body="Friday evening works for me."
          onLike={noop} onReply={noop} onShare={noop} />
          <PostView reply name="Anonymous" date="2m" href="#" body="I can bring the projector."
            onLike={noop} onReply={noop} onShare={noop} />
        </ThreadReplies></html.div>
      </>} />
    </Artboard>
    <Artboard id="board-menu" name="Board switcher" style={{ ...screen, width: 420, height: 168, padding: 16 }}>
      <html.div style={previewStyle.switcher}>
        {toolbar}
        <html.div style={previewStyle.menu}><BoardChoices names={['', 'meetups']} current="" /></html.div>
      </html.div>
    </Artboard>
    <Artboard id="compose-poll" name="Compose poll" style={{ ...screen, width: 560, height: 560, padding: 16 }}>
      <ComposerView {...board} poll title="Create a poll" body={question} options={options.map(o => o.label)}
        bytes={new TextEncoder().encode(pollMemo).length} ready />
    </Artboard>
    <Artboard id="review-payment" name="Review payment" style={{ ...screen, width: 360, height: 708, padding: 16 }}>
      <PaymentView subject="post" memo={fixtureMemo} total="0.001" price="0.001" address={receiver} uri={uri}
        copied={false} notice="" closeLabel="Edit" onClose={noop} onCopy={noop} onCopyLink={noop}
        qr={qrImage} />
    </Artboard>
  </>, { projectId: 'zpublish', rootId: 'board' }))
}
