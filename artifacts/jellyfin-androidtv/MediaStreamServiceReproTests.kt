package org.jellyfin.playback.core.mediastream

import io.kotest.core.spec.style.FunSpec
import io.kotest.matchers.collections.shouldNotContain
import io.kotest.matchers.shouldBe
import io.mockk.every
import io.mockk.mockk
import io.mockk.mockkStatic
import io.mockk.unmockkStatic
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.MainCoroutineDispatcher
import kotlinx.coroutines.Runnable
import kotlinx.coroutines.delay
import org.jellyfin.playback.core.NoOpPlayerVolumeState
import org.jellyfin.playback.core.PlaybackManager
import org.jellyfin.playback.core.PlaybackManagerOptions
import org.jellyfin.playback.core.backend.BasePlayerBackend
import org.jellyfin.playback.core.model.PositionInfo
import org.jellyfin.playback.core.queue.QueueEntry
import org.jellyfin.playback.core.queue.QueueEntryMetadata
import org.jellyfin.playback.core.queue.QueueService
import org.jellyfin.playback.core.queue.metadata
import org.jellyfin.playback.core.queue.queue
import org.jellyfin.playback.core.queue.supplier.QueueSupplier
import org.jellyfin.playback.core.support.PlaySupportReport
import org.jellyfin.playback.core.timedevent.TimedEvent
import org.jellyfin.playback.core.ui.PlayerSubtitleView
import org.jellyfin.playback.core.ui.PlayerSurfaceView
import kotlin.coroutines.CoroutineContext
import kotlin.time.Duration
import kotlin.time.Duration.Companion.seconds

private object TestMainDispatcher : MainCoroutineDispatcher() {
	override val immediate: MainCoroutineDispatcher get() = this
	override fun dispatch(context: CoroutineContext, block: Runnable) = Dispatchers.Default.dispatch(context, block)
}

private fun entry(name: String): QueueEntry = QueueEntry().apply {
	metadata = QueueEntryMetadata(mediaId = name, title = name)
}

private class SimpleSupplier(private val items: List<QueueEntry>) : QueueSupplier {
	override val size: Int get() = items.size
	override suspend fun getItem(index: Int): QueueEntry? = items.getOrNull(index)
}

private class RecordingBackend : BasePlayerBackend() {
	val playedItems = mutableListOf<QueueEntry>()
	override fun supportsStream(stream: MediaStream): PlaySupportReport = mockk(relaxed = true)
	override fun setSurfaceView(surfaceView: PlayerSurfaceView?) = Unit
	override fun setSubtitleView(surfaceView: PlayerSubtitleView?) = Unit
	override fun prepareItem(item: QueueEntry) = Unit
	override fun playItem(item: QueueEntry) { playedItems.add(item) }
	override fun play() = Unit
	override fun pause() = Unit
	override fun stop() = Unit
	override fun seekTo(position: Duration) = Unit
	override fun setScrubbing(scrubbing: Boolean) = Unit
	override fun setSpeed(speed: Float) = Unit
	override fun getPositionInfo(): PositionInfo = PositionInfo.EMPTY
	override fun setTimedEvents(timedEvents: List<TimedEvent>) = Unit
}

class MediaStreamServiceReproTests : FunSpec({
	beforeSpec {
		mockkStatic(Dispatchers::class)
		every { Dispatchers.Main } returns TestMainDispatcher
	}

	afterSpec {
		unmockkStatic(Dispatchers::class)
	}

	test("BUG-3a: Stale failed stream resolution for A skips newly selected valid entry B") {
		val a = entry("A")
		val b = entry("B")
		val c = entry("C")
		val aStarted = CompletableDeferred<Unit>()
		val aRelease = CompletableDeferred<PlayableMediaStream?>()

		val resolver = object : MediaStreamResolver {
			override suspend fun getStream(queueEntry: QueueEntry): PlayableMediaStream? {
				return if (queueEntry === a) {
					aStarted.complete(Unit)
					aRelease.await()
				} else {
					PlayableMediaStream(
						identifier = "id-${queueEntry.metadata.mediaId}",
						conversionMethod = MediaConversionMethod.None,
						container = MediaStreamContainer("mp3"),
						tracks = emptyList(),
						queueEntry = queueEntry,
						url = "https://example.com/${queueEntry.metadata.mediaId}",
					)
				}
			}
		}

		val backend = RecordingBackend()
		val manager = PlaybackManager(
			backend = backend,
			services = mutableListOf(QueueService(), MediaStreamService(listOf(resolver), Duration.ZERO)),
			options = PlaybackManagerOptions(
				playerVolumeState = NoOpPlayerVolumeState(),
				defaultRewindAmount = { 10.seconds },
				defaultFastForwardAmount = { 10.seconds },
			),
		)

		manager.queue.addSupplier(SimpleSupplier(listOf(a, b, c)))
		aStarted.await()

		// While A is resolving on IO, user skips to B
		manager.queue.setIndex(1)
		manager.queue.entry.value shouldBe b

		// Now stale A resolution fails (returns null)
		aRelease.complete(null)
		delay(150)

		// Queue must stay on B (and play B), NOT call queue.next() skipping B to C!
		manager.queue.entry.value shouldBe b
	}

	test("BUG-3b: Stale succeeded stream resolution for A plays A even after user called stop()") {
		val a = entry("A")
		val aStarted = CompletableDeferred<Unit>()
		val aRelease = CompletableDeferred<PlayableMediaStream?>()

		val resolver = object : MediaStreamResolver {
			override suspend fun getStream(queueEntry: QueueEntry): PlayableMediaStream? {
				aStarted.complete(Unit)
				return aRelease.await()
			}
		}

		val backend = RecordingBackend()
		val manager = PlaybackManager(
			backend = backend,
			services = mutableListOf(QueueService(), MediaStreamService(listOf(resolver), Duration.ZERO)),
			options = PlaybackManagerOptions(
				playerVolumeState = NoOpPlayerVolumeState(),
				defaultRewindAmount = { 10.seconds },
				defaultFastForwardAmount = { 10.seconds },
			),
		)

		manager.queue.addSupplier(SimpleSupplier(listOf(a)))
		aStarted.await()

		// User stops playback before A finishes resolving
		manager.state.stop()
		manager.queue.entry.value shouldBe null

		// A finishes resolving late
		aRelease.complete(
			PlayableMediaStream(
				identifier = "id-A",
				conversionMethod = MediaConversionMethod.None,
				container = MediaStreamContainer("mp3"),
				tracks = emptyList(),
				queueEntry = a,
				url = "https://example.com/A",
			)
		)
		delay(150)

		// Stopped player must NOT start playing A!
		backend.playedItems shouldNotContain a
	}
})
