package org.jellyfin.playback.core.queue

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.collections.shouldHaveSize
import io.kotest.matchers.ints.shouldBeLessThan
import io.kotest.matchers.nulls.shouldBeNull
import io.kotest.matchers.nulls.shouldNotBeNull
import io.kotest.matchers.shouldBe
import io.kotest.matchers.shouldNotBe
import io.mockk.mockk
import kotlinx.coroutines.delay
import org.jellyfin.playback.core.NoOpPlayerVolumeState
import org.jellyfin.playback.core.PlaybackManager
import org.jellyfin.playback.core.PlaybackManagerOptions
import org.jellyfin.playback.core.backend.BasePlayerBackend
import org.jellyfin.playback.core.mediastream.MediaConversionMethod
import org.jellyfin.playback.core.mediastream.MediaStream
import org.jellyfin.playback.core.mediastream.MediaStreamContainer
import org.jellyfin.playback.core.mediastream.PlayableMediaStream
import org.jellyfin.playback.core.model.PlaybackOrder
import org.jellyfin.playback.core.model.PositionInfo
import org.jellyfin.playback.core.queue.order.RandomOrderIndexProvider
import org.jellyfin.playback.core.queue.order.ShuffleOrderIndexProvider
import org.jellyfin.playback.core.queue.supplier.QueueSupplier
import org.jellyfin.playback.core.support.PlaySupportReport
import org.jellyfin.playback.core.timedevent.TimedEvent
import org.jellyfin.playback.core.ui.PlayerSubtitleView
import org.jellyfin.playback.core.ui.PlayerSurfaceView
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds

private fun testEntry(name: String): QueueEntry = QueueEntry().apply {
	metadata = QueueEntryMetadata(mediaId = name, title = name)
}

private class ListQueueSupplier(private val items: List<QueueEntry>) : QueueSupplier {
	override val size: Int get() = items.size
	override suspend fun getItem(index: Int): QueueEntry? = items.getOrNull(index)
}

private class FakeBackend : BasePlayerBackend() {
	val playedItems = mutableListOf<QueueEntry>()
	val preparedItems = mutableListOf<QueueEntry>()
	var stopCount = 0

	override fun supportsStream(stream: MediaStream): PlaySupportReport = mockk(relaxed = true)
	override fun setSurfaceView(surfaceView: PlayerSurfaceView?) = Unit
	override fun setSubtitleView(surfaceView: PlayerSubtitleView?) = Unit
	override fun prepareItem(item: QueueEntry) { preparedItems.add(item) }
	override fun playItem(item: QueueEntry) { playedItems.add(item) }
	override fun play() = Unit
	override fun pause() = Unit
	override fun stop() { stopCount++ }
	override fun seekTo(position: Duration) = Unit
	override fun setScrubbing(scrubbing: Boolean) = Unit
	override fun setSpeed(speed: Float) = Unit
	override fun getPositionInfo(): PositionInfo = PositionInfo.EMPTY
	override fun setTimedEvents(timedEvents: List<TimedEvent>) = Unit

	fun emitMediaStreamEnd(stream: PlayableMediaStream) {
		listener?.onMediaStreamEnd(stream, Duration.ZERO)
	}
}

private fun makeStream(entry: QueueEntry) = PlayableMediaStream(
	identifier = "id-${entry.metadata.mediaId}",
	conversionMethod = MediaConversionMethod.None,
	container = MediaStreamContainer("mp3"),
	tracks = emptyList(),
	queueEntry = entry,
	url = "https://example.com/${entry.metadata.mediaId}",
)

private fun createManager(backend: FakeBackend = FakeBackend()): PlaybackManager {
	val services = mutableListOf<org.jellyfin.playback.core.plugin.PlayerService>(QueueService())
	val options = PlaybackManagerOptions(
		playerVolumeState = NoOpPlayerVolumeState(),
		defaultRewindAmount = { 10.seconds },
		defaultFastForwardAmount = { 10.seconds },
	)
	return PlaybackManager(backend, services, options)
}

class PlaybackStateMachineReproTests : FunSpec({
	test("BUG-1a: ShuffleOrderIndexProvider generates out-of-bounds index == size") {
		val seen = mutableSetOf<Int>()
		repeat(50) {
			val p = ShuffleOrderIndexProvider()
			seen.addAll(p.provideIndices(amount = 3, size = 3, playedIndices = emptyList(), currentIndex = 0))
		}
		seen.forEach { it shouldBeLessThan 3 }
	}

	test("BUG-1b: ShuffleOrderIndexProvider consecutive provideIndices(1) returns same peeked index") {
		val provider = ShuffleOrderIndexProvider()
		val first = provider.provideIndices(amount = 1, size = 4, playedIndices = listOf(0), currentIndex = 0).first()
		val second = provider.provideIndices(amount = 1, size = 4, playedIndices = listOf(0), currentIndex = 0).first()
		second shouldBe first
	}

	test("BUG-1c: ShuffleOrderIndexProvider provideIndices(amount=3) produces distinct indices excluding currentIndex") {
		var sawDuplicateOrCurrent = false
		repeat(50) {
			val p = ShuffleOrderIndexProvider()
			val res = p.provideIndices(amount = 3, size = 4, playedIndices = emptyList(), currentIndex = 0).toList()
			if (res.distinct().size != res.size || 0 in res) {
				sawDuplicateOrCurrent = true
			}
		}
		sawDuplicateOrCurrent shouldBe false
	}

	test("BUG-1d: RandomOrderIndexProvider does not crash on size == 0") {
		val provider = RandomOrderIndexProvider()
		val res = provider.provideIndices(amount = 1, size = 0, playedIndices = emptyList(), currentIndex = Queue.INDEX_NONE)
		res shouldHaveSize 0
	}

	test("BUG-2a: QueueService.clear() resets removedEntries so next queue estimatedSize and next() work") {
		val manager = createManager()
		val a1 = testEntry("A1")
		val a2 = testEntry("A2")
		manager.queue.addSupplier(ListQueueSupplier(listOf(a1, a2)))
		manager.queue.setIndex(0)
		manager.queue.peekNext(2)
		manager.queue.removeEntry(a1)
		manager.queue.removeEntry(a2)

		manager.queue.clear()

		val b1 = testEntry("B1")
		val b2 = testEntry("B2")
		manager.queue.addSupplier(ListQueueSupplier(listOf(b1, b2)))
		manager.queue.setIndex(0)

		manager.queue.estimatedSize shouldBe 2
		manager.queue.next() shouldBe b2
	}

	test("BUG-2b: QueueService.clear() resets orderIndexProvider so stale shuffle indices do not kill next queue") {
		val manager = createManager()
		manager.state.setPlaybackOrder(PlaybackOrder.SHUFFLE)
		delay(50)

		val bigQueue = (0 until 10).map { testEntry("Big$it") }
		manager.queue.addSupplier(ListQueueSupplier(bigQueue))
		manager.queue.setIndex(0)
		manager.queue.peekNext(10)

		// Play a new small 2-track album while still in SHUFFLE mode (exact RewriteMediaManager.playNow flow)
		manager.state.setPlaybackOrder(PlaybackOrder.SHUFFLE)
		manager.queue.clear()
		val smallQueue = listOf(testEntry("Small0"), testEntry("Small1"))
		manager.queue.addSupplier(ListQueueSupplier(smallQueue))
		manager.queue.setIndex(0)

		val next = manager.queue.next()
		next.shouldNotBeNull()
	}

	test("BUG-2c: QueueService.removeEntry() on last/only active entry clears entry and keeps entryIndex consistent") {
		val manager = createManager()
		val a = testEntry("A")
		val b = testEntry("B")
		manager.queue.addSupplier(ListQueueSupplier(listOf(a, b)))
		manager.queue.setIndex(1)

		manager.queue.removeEntry(b)

		manager.queue.entry.value shouldNotBe b
		manager.queue.entry.value.shouldBeNull()
		manager.queue.entryIndex.value shouldBe Queue.INDEX_NONE
	}

	test("BUG-2d: Stale MediaStreamEnded for previous entry does not advance newly selected entry") {
		val backend = FakeBackend()
		val manager = createManager(backend)
		val a = testEntry("A")
		val b = testEntry("B")
		val c = testEntry("C")
		manager.queue.addSupplier(ListQueueSupplier(listOf(a, b, c)))
		manager.queue.setIndex(0)
		delay(50)

		manager.queue.setIndex(1)
		manager.queue.entry.value shouldBe b

		backend.emitMediaStreamEnd(makeStream(a))
		delay(100)

		manager.queue.entry.value shouldBe b
	}
})
