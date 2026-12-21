package com.oriens.oriens_api.entertainment.application;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * One line of the Histórico: a record with its entry, item and cycle. {@code cycleVersion} goes to the If-Match of a
 * date edit or a removal; any change to the cycle's records moves it.
 */
@Schema(name = "EntertainmentHistoryRecord")
public record HistoryRecordView(Long entryId, LibraryEntryView.Item item, Long cycleId, int cycleNumber, long cycleVersion,
                                LibraryEntryView.Event record) {}
