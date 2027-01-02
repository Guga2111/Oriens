// Generated from docs/contracts/openapi.json by `bun run api:types`. Do not edit.

export interface paths {
    "/.well-known/oauth-protected-resource": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpMetadataController_resource"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/.well-known/oauth-protected-resource/mcp": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpMetadataController_resource_mcp"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/csrf": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AuthController_csrf"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/login": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AuthController_login"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/logout": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["AuthController_logout"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/auth/me": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["AuthController_me"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/collections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCollectionController_list"];
        put?: never;
        post: operations["EntertainmentCollectionController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/collections/{collectionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCollectionController_detail"];
        put: operations["EntertainmentCollectionController_rename"];
        post?: never;
        delete: operations["EntertainmentCollectionController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/collections/{collectionId}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentCollectionController_addItem"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/collections/{collectionId}/items/{entryId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["EntertainmentCollectionController_removeItem"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/collections/{collectionId}/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["EntertainmentCollectionController_reorder"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/discover": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCatalogController_discover"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/discover/sources": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCatalogController_discoverSources"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/history": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentHistoryController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/history/{recordId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["EntertainmentHistoryController_delete"];
        options?: never;
        head?: never;
        patch: operations["EntertainmentHistoryController_redate"];
        trace?: never;
    };
    "/api/v1/entertainment/items/resolve": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentCatalogController_resolve"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentLibraryController_list"];
        put?: never;
        post: operations["EntertainmentLibraryController_add"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentLibraryController_detail"];
        put?: never;
        post?: never;
        delete: operations["EntertainmentLibraryController_delete"];
        options?: never;
        head?: never;
        patch: operations["EntertainmentLibraryController_patch"];
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/cycles": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentLibraryController_startCycle"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/cycles/{cycleId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["EntertainmentLibraryController_discardCycle"];
        options?: never;
        head?: never;
        patch: operations["EntertainmentLibraryController_patchCycle"];
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/cycles/{cycleId}/quotes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentQuoteController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/episodes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentLibraryController_episodes"];
        put?: never;
        post: operations["EntertainmentLibraryController_markEpisodes"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/episodes/{season}/{episode}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["EntertainmentLibraryController_unmarkEpisode"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/game-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentLibraryController_addGameSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/quotes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentQuoteController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/quotes/{quoteId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["EntertainmentQuoteController_edit"];
        post?: never;
        delete: operations["EntertainmentQuoteController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/reading-sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentLibraryController_addReadingSession"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/records/{recordId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["EntertainmentLibraryController_deleteRecord"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/related": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentLibraryController_related"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/watch": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["EntertainmentLibraryController_watch"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/library/{entryId}/watch-providers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentLibraryController_watchProviders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/pick": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentPickController_pick"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/pick/pool": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentPickController_pool"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/releases": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCatalogController_releases"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentCatalogController_search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/entertainment/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["EntertainmentSummaryController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/entries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["FinancialEntryController_getAllEntries"];
        put?: never;
        post: operations["FinancialEntryController_createEntry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/entries/count": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["FinancialEntryController_countEntries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/entries/recurring": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["FinancialEntryController_getRecurringEntries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/entries/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["FinancialEntryController_getEntry"];
        put: operations["FinancialEntryController_updateEntry"];
        post?: never;
        delete: operations["FinancialEntryController_deleteEntry"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["InvestmentController_list"];
        put?: never;
        post: operations["InvestmentController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/movements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["InvestmentController_movements"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["InvestmentController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["InvestmentController_get"];
        put?: never;
        post?: never;
        delete: operations["InvestmentController_delete"];
        options?: never;
        head?: never;
        patch: operations["InvestmentController_patch"];
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/{id}/movements": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["InvestmentController_addMovement"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/{id}/movements/{movementId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["InvestmentController_replaceMovement"];
        post?: never;
        delete: operations["InvestmentController_deleteMovement"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/{id}/valuations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["InvestmentController_valuations"];
        put?: never;
        post: operations["InvestmentController_addValuation"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/investments/{id}/valuations/{valuationId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["InvestmentController_replaceValuation"];
        post?: never;
        delete: operations["InvestmentController_deleteValuation"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/tags": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TagController_getAllTags"];
        put?: never;
        post: operations["TagController_createTag"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/tags/custom": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TagController_getCustomTags"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/tags/default": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TagController_getDefaultTags"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/financial/user/{userId}/tags/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TagController_getTag"];
        put: operations["TagController_updateTag"];
        post?: never;
        delete: operations["TagController_deleteTag"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["GoalController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/user/{userId}/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["GoalController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/user/{userId}/tree": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["GoalController_tree"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["GoalController_delete"];
        options?: never;
        head?: never;
        patch: operations["GoalController_patch"];
        trace?: never;
    };
    "/api/v1/goals/{id}/milestones": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["GoalController_createMilestone"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/{id}/milestones/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["GoalController_orderMilestones"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/goals/{id}/milestones/{milestoneId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["GoalController_deleteMilestone"];
        options?: never;
        head?: never;
        patch: operations["GoalController_patchMilestone"];
        trace?: never;
    };
    "/api/v1/habits/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HabitController_summary"];
        put?: never;
        post: operations["HabitController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/occurrences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HabitController_occurrences"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HabitController_update"];
        post?: never;
        delete: operations["HabitController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}/archive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HabitController_archive"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}/executions/{date}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HabitController_execution"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}/pauses": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HabitController_pause"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}/pauses/{startDate}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["HabitController_resumePause"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/habits/user/{userId}/{id}/unarchive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HabitController_unarchive"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthDiaryController_day"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}/meals/{meal}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthDiaryController_adjust"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}/meals/{meal}/items": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthDiaryController_add"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}/meals/{meal}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthDiaryController_answer"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}/plan": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthDiaryController_choosePlan"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/days/{date}/water": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthDiaryController_drink"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/pending-meals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthDiaryController_pending"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/plans": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthMealPlanController_list"];
        put?: never;
        post: operations["HealthMealPlanController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/plans/{planId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthMealPlanController_get"];
        put: operations["HealthMealPlanController_edit"];
        post?: never;
        delete: operations["HealthMealPlanController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/diet/water/{waterId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["HealthDiaryController_removeWater"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/evolution": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthOverviewController_evolution"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthExerciseController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/catalog/{exerciseId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthExerciseController_catalogExercise"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/catalog/{exerciseId}/note": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthExerciseController_annotate"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/custom": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthCustomExerciseController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/custom/photos/content/{photoId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthCustomExerciseController_photo"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/custom/{exerciseId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthCustomExerciseController_get"];
        put: operations["HealthCustomExerciseController_edit"];
        post?: never;
        delete: operations["HealthCustomExerciseController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/custom/{exerciseId}/note": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthCustomExerciseController_annotate"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/exercises/custom/{exerciseId}/photos/{position}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthCustomExerciseController_putPhoto"];
        post?: never;
        delete: operations["HealthCustomExerciseController_removePhoto"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/foods": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthFoodController_search"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/foods/custom": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthFoodController_list"];
        put?: never;
        post: operations["HealthFoodController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/foods/custom/{foodId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthFoodController_get"];
        put: operations["HealthFoodController_edit"];
        post?: never;
        delete: operations["HealthFoodController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/foods/recent": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthFoodController_recent"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/meals": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSavedMealController_list"];
        put?: never;
        post: operations["HealthSavedMealController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/meals/photos/content/{photoId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSavedMealController_photo"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/meals/{mealId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSavedMealController_get"];
        put: operations["HealthSavedMealController_edit"];
        post?: never;
        delete: operations["HealthSavedMealController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/meals/{mealId}/photo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthSavedMealController_putPhoto"];
        post?: never;
        delete: operations["HealthSavedMealController_removePhoto"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/profile": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthProfileController_get"];
        put: operations["HealthProfileController_save"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/profile/invite-dismissal": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthProfileController_dismissInvite"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/profile/plan-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthProfileController_preview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthOverviewController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/weights": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthWeightController_list"];
        put?: never;
        post: operations["HealthWeightController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/weights/preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthWeightController_preview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/weights/{weightId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthWeightController_edit"];
        post?: never;
        delete: operations["HealthWeightController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/recovery": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSessionController_recovery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/routine-templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthRoutineController_suggestions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/routines": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthRoutineController_list"];
        put?: never;
        post: operations["HealthRoutineController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/routines/{routineId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthRoutineController_get"];
        put: operations["HealthRoutineController_edit"];
        post?: never;
        delete: operations["HealthRoutineController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/routines/{routineId}/activation": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthRoutineController_activate"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSessionController_history"];
        put?: never;
        post: operations["HealthSessionController_start"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/current": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSessionController_current"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["HealthSessionController_get"];
        put?: never;
        post?: never;
        delete: operations["HealthSessionController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}/exercises": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthSessionController_arrangeExercises"];
        post: operations["HealthSessionController_addExercises"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}/exercises/{sessionExerciseId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthSessionController_swapExercise"];
        post?: never;
        delete: operations["HealthSessionController_removeExercise"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}/exercises/{sessionExerciseId}/sets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthSessionController_addSet"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}/finish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["HealthSessionController_finish"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/health/workouts/sessions/{sessionId}/sets/{setId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["HealthSessionController_writeSet"];
        post?: never;
        delete: operations["HealthSessionController_removeSet"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/authorization-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/authorization-requests/{id}/decision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["McpController_decision"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/connections": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpController_list"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/connections/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpController_detail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["McpController_patch"];
        trace?: never;
    };
    "/api/v1/integrations/mcp/connections/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpController_events"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/connections/{id}/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["McpController_revoke"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/integrations/mcp/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["McpController_setup"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notifications/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["NotificationController_clearAll"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notifications/user/{userId}/last-notifications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["NotificationController_getLast5Notifications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/notifications/user/{userId}/read-all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["NotificationController_markAllNotificationAsRead"];
        trace?: never;
    };
    "/api/v1/notifications/{notificationId}/read": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["NotificationController_markAsRead"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_list"];
        put?: never;
        post: operations["ProjectController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/user/{userId}/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_list_all"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/user/{userId}/sidebar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_sidebar"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/user/{userId}/summary": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_summary"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_get"];
        put?: never;
        post?: never;
        delete: operations["ProjectController_delete"];
        options?: never;
        head?: never;
        patch: operations["ProjectController_patch"];
        trace?: never;
    };
    "/api/v1/project/{id}/activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_activity"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/archive": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ProjectController_archive"];
        trace?: never;
    };
    "/api/v1/project/{id}/board": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_board"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/board-defaults": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ProjectController_defaults"];
        trace?: never;
    };
    "/api/v1/project/{id}/columns": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectController_column"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/columns/order": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["ProjectController_order"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/columns/{columnId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ProjectController_patchColumn"];
        trace?: never;
    };
    "/api/v1/project/{id}/columns/{columnId}/remove": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectController_removeColumn"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/deletion-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["ProjectController_preview"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/favorite": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ProjectController_favorite"];
        trace?: never;
    };
    "/api/v1/project/{id}/mode": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["ProjectController_mode"];
        trace?: never;
    };
    "/api/v1/project/{id}/objectives": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["ProjectController_objective"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/project/{id}/objectives/{objectiveId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["ProjectController_deleteObjective"];
        options?: never;
        head?: never;
        patch: operations["ProjectController_patchObjective"];
        trace?: never;
    };
    "/api/v1/project/{id}/picture": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["ProjectController_picture"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/activity": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_activity"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/dashboard": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_getStatistics"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/finance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_finance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/planning": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_planning"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/streak": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_streak"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/statistics/user/{userId}/tasks": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["StatisticsController_tasks"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/admin/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["SupportController_getDashboardStats"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/admin/tickets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["SupportController_getAllTicketsAdmin"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/ticket/{ticketId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["SupportController_getTicketById"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/ticket/{ticketId}/priority": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["SupportController_updateTicketPriority"];
        trace?: never;
    };
    "/api/v1/support/ticket/{ticketId}/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["SupportController_updateTicketStatus"];
        trace?: never;
    };
    "/api/v1/support/user/{userId}/ticket": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["SupportController_createSupportTicket"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/support/user/{userId}/tickets/count/open": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["SupportController_countOpenTickets"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task-labels/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskLabelController_list"];
        put?: never;
        post: operations["TaskLabelController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task-labels/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["TaskLabelController_update"];
        post?: never;
        delete: operations["TaskLabelController_delete"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/attachments/content/{taskId}/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskAttachmentController_download"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/user/{userId}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_day"];
        put?: never;
        post: operations["TaskController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/user/{userId}/all": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_all"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/user/{userId}/planning-count": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_planningCount"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/user/{userId}/range": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_range"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/user/{userId}/summary/weekly-counts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_weekly"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskController_get"];
        put: operations["TaskController_retiredPut"];
        post?: never;
        delete: operations["TaskController_delete"];
        options?: never;
        head?: never;
        patch: operations["TaskController_patch"];
        trace?: never;
    };
    "/api/v1/task/{taskId}/attachments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["TaskAttachmentController_upload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/task/{taskId}/attachments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["TaskAttachmentController_link"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["UserController_getUserByEmail"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user/admin/all-users": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["UserController_getAllUsers"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user/admin/stats": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["UserController_getUserTotals"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user/admin/{userId}/role/{role}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["UserController_updateUserRole"];
        trace?: never;
    };
    "/api/v1/user/register": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post: operations["UserController_saveUser"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["UserController_getUserById"];
        put?: never;
        post?: never;
        delete: operations["UserController_deleteUser"];
        options?: never;
        head?: never;
        patch: operations["UserController_updatePhoneNumber"];
        trace?: never;
    };
    "/api/v1/user/{id}/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put: operations["UserController_uploadProfileAvatar"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/user/{id}/preferences": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["UserController_getUserPreferences"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch: operations["UserController_updateUserPreferences"];
        trace?: never;
    };
    "/api/v1/work/home/quick-links": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["WorkHomeController_links"];
        put?: never;
        post: operations["WorkHomeController_create"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/api/v1/work/home/quick-links/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        delete: operations["WorkHomeController_delete"];
        options?: never;
        head?: never;
        patch: operations["WorkHomeController_update"];
        trace?: never;
    };
    "/api/v1/work/home/recents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get: operations["WorkHomeController_recents"];
        put?: never;
        post: operations["WorkHomeController_visit"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        Activity: {
            /** Format: date */
            coverageFrom?: string;
            days?: components["schemas"]["DayCount"][];
            period?: components["schemas"]["Period"];
            previousDays?: components["schemas"]["DayCount"][];
            /** Format: int64 */
            previousTotal?: number;
            /** Format: int64 */
            total?: number;
        };
        /** @description Erro da API em Problem Details (RFC 9457). */
        ApiProblem: {
            /**
             * @description Código estável do erro.
             * @example NOT_FOUND
             */
            code: string;
            /**
             * @description Mensagem em pt-BR para o usuário.
             * @example Recurso não encontrado.
             */
            detail: string;
            /** @description Campos recusados; vazio quando o erro não é de um campo. */
            errors: components["schemas"]["ApiProblemField"][];
            /**
             * Format: int32
             * @example 404
             */
            status: number;
            /**
             * @description Nome do status HTTP.
             * @example Not Found
             */
            title: string;
            /** @description Identificador do erro nos logs, igual ao cabeçalho X-Request-Id. */
            traceId: string;
            /**
             * @description Sempre about:blank: o campo code identifica o erro.
             * @example about:blank
             */
            type: string;
        };
        ApiProblemField: {
            field: string;
            message: string;
        };
        ArchiveChange: {
            archived?: boolean;
            /** Format: int64 */
            version?: number;
        };
        BoardColumn: {
            /** Format: int64 */
            id?: number;
            /** @enum {string} */
            kind?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            name?: string;
            /** Format: int32 */
            position?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            totalCount?: number;
            /** Format: int64 */
            version?: number;
            /** Format: int64 */
            visibleCount?: number;
        };
        BoardConfigMutation: {
            columns?: components["schemas"]["ColumnView"][];
            /** Format: int64 */
            defaultCompletedColumnId?: number;
            /** Format: int64 */
            defaultPendingColumnId?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
        };
        BoardDefaults: {
            /** Format: int64 */
            completedColumnId?: number;
            /** Format: int64 */
            pendingColumnId?: number;
            /** Format: int64 */
            projectVersion?: number;
        };
        BoardResponse: {
            columns?: components["schemas"]["BoardColumn"][];
            filtered?: boolean;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
            tasks?: components["schemas"]["TaskView"][];
            total?: components["schemas"]["TaskCounts"];
            visible?: components["schemas"]["TaskCounts"];
        };
        Category: {
            amount?: number;
            /** Format: int64 */
            entries?: number;
            name?: string;
            /** Format: int64 */
            tagId?: number;
        };
        ChartDTO: {
            tasksCompletedByTimeRangeDTOS?: components["schemas"]["TasksCompletedByTimeRangeDTO"][];
        };
        ClassTotal: {
            /** @enum {string} */
            assetClass?: "FIXED_INCOME" | "STOCKS" | "REAL_ESTATE_FUNDS" | "OTHER";
            /** Format: int64 */
            investments?: number;
            total?: number;
        };
        ColumnLink: {
            /** Format: int64 */
            id?: number;
            /** @enum {string} */
            kind?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            name?: string;
        };
        ColumnRemoval: {
            invalidateBoard?: boolean;
            /** Format: int64 */
            movedTaskCount?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
        };
        ColumnView: {
            /** Format: int64 */
            id?: number;
            /** @enum {string} */
            kind?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            name?: string;
            /** Format: int32 */
            position?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            version?: number;
        };
        Connection: {
            allowStandaloneTasks?: boolean;
            allowedProjectIds?: number[];
            allowedProjects?: components["schemas"]["ProjectChoice"][];
            /** Format: date-time */
            authorizedAt?: string;
            clientId?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date-time */
            expiresAt?: string;
            /** Format: uuid */
            id?: string;
            /** Format: date-time */
            lastUsedAt?: string;
            name?: string;
            /** Format: int64 */
            policyRevision?: number;
            /** Format: date-time */
            revokedAt?: string;
            scopes?: string[];
            /** Format: int64 */
            userId?: number;
            /** Format: int64 */
            version?: number;
        };
        Create: {
            /** @enum {string} */
            assetClass: "FIXED_INCOME" | "STOCKS" | "REAL_ESTATE_FUNDS" | "OTHER";
            initialValue: number;
            name: string;
            /** Format: date */
            valuedOn: string;
        };
        CreateColumn: {
            /** @enum {string} */
            kind?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            name?: string;
            /** Format: int64 */
            projectVersion?: number;
        };
        CreateGoal: {
            category?: string;
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            icon?: string;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
        };
        CreateMilestone: {
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
        };
        CreateObjective: {
            description?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            projectVersion?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
        };
        CreateProject: {
            color?: string;
            description?: string;
            /** @enum {string} */
            mode?: "SIMPLE" | "DEVELOPMENT";
            objectives?: components["schemas"]["NewObjective"][];
            title?: string;
        };
        CreateTask: {
            /** Format: int64 */
            columnId?: number;
            description?: string;
            descriptionDoc?: components["schemas"]["TaskDescriptionDocument"];
            /** Format: date */
            dueDate?: string;
            labelIds?: number[];
            location?: components["schemas"]["Location"];
            /** Format: int64 */
            milestoneId?: number;
            /** Format: int64 */
            objectiveId?: number;
            /** Format: date */
            plannedDate?: string;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
            /** Format: time-local */
            startTime?: string;
            title?: string;
        };
        CsrfView: {
            registrationEnabled?: boolean;
        };
        Day: {
            /** Format: date */
            date?: string;
            state?: string;
        };
        DayCount: {
            /** Format: int64 */
            completed?: number;
            /** Format: date */
            date?: string;
        };
        DayResponse: {
            completed?: components["schemas"]["TaskView"][];
            /** Format: date */
            date?: string;
            deadlineAttention?: components["schemas"]["TaskView"][];
            planned?: components["schemas"]["TaskView"][];
            previousPlans?: components["schemas"]["TaskView"][];
            timezone?: string;
        };
        Decision: {
            allowStandaloneTasks?: boolean;
            allowedProjectIds?: number[];
            approve?: boolean;
            name?: string;
            scopes?: string[];
            /** Format: int64 */
            version?: number;
        };
        DeletionPreview: {
            /** Format: int64 */
            columnCount?: number;
            /** Format: int64 */
            objectiveCount?: number;
            /** Format: int64 */
            projectVersion?: number;
            /** Format: int64 */
            taskCount?: number;
        };
        DownloadLink: {
            contentType?: string;
            /** Format: date-time */
            expiresAt?: string;
            /** Format: uuid */
            id?: string;
            url?: string;
        };
        EntertainmentActivity: {
            /** Format: int64 */
            entryId?: number;
            item?: components["schemas"]["EntertainmentLibraryItem"];
            record?: components["schemas"]["EntertainmentConsumptionRecord"];
        };
        EntertainmentAddLibraryEntry: {
            /** Format: int64 */
            mediaItemId: number;
        };
        EntertainmentBookOffer: {
            buyUrl?: string;
            formats?: ("EPUB" | "PDF")[];
            readerUrl?: string;
            /** @enum {string} */
            saleability?: "FOR_SALE" | "FREE" | "FOR_PREORDER" | "NOT_FOR_SALE";
            /** @enum {string} */
            viewability?: "PARTIAL" | "ALL_PAGES";
        };
        EntertainmentCollection: {
            covers?: components["schemas"]["EntertainmentLibraryItem"][];
            /** Format: date-time */
            createdAt?: string;
            description?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            itemCount?: number;
            name?: string;
            types?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
        };
        EntertainmentCollectionDetail: {
            collection?: components["schemas"]["EntertainmentCollection"];
            items?: components["schemas"]["EntertainmentLibraryEntry"][];
        };
        EntertainmentCollectionInput: {
            description?: string;
            name: string;
        };
        EntertainmentCollectionItemInput: {
            /** Format: int64 */
            entryId: number;
        };
        EntertainmentCollectionOrder: {
            entryIds: number[];
        };
        EntertainmentConsumptionCycle: {
            /** @enum {string} */
            completionType?: "MAIN" | "FULL";
            /** Format: date */
            finishedOn?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            minutesPlayed?: number;
            notes?: string;
            /** Format: int32 */
            number?: number;
            platform?: string;
            /** Format: int32 */
            quotes?: number;
            /** Format: int32 */
            rating?: number;
            /** Format: date */
            startedOn?: string;
            /** @enum {string} */
            status?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
            /** Format: int32 */
            totalPages?: number;
            /** Format: int64 */
            version?: number;
        };
        EntertainmentConsumptionRecord: {
            /** Format: date-time */
            createdAt?: string;
            /** Format: int32 */
            endPage?: number;
            /** Format: int32 */
            episode?: number;
            /** @enum {string} */
            fromStatus?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            minutes?: number;
            /** Format: date */
            occurredOn?: string;
            platform?: string;
            /** Format: int32 */
            rating?: number;
            /** Format: int32 */
            season?: number;
            /** Format: int32 */
            startPage?: number;
            /** @enum {string} */
            toStatus?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
            /** @enum {string} */
            type?: "EPISODE" | "GAME_SESSION" | "READING_SESSION" | "WATCH" | "STATUS" | "RATING";
        };
        EntertainmentContinueItem: {
            entry?: components["schemas"]["EntertainmentLibraryEntry"];
            lastSession?: components["schemas"]["EntertainmentLastSession"];
            upcomingEpisode?: components["schemas"]["EpisodeRef"];
            /** Format: date */
            upcomingOn?: string;
        };
        EntertainmentDiscoverCapabilities: {
            ageRatings?: ("L" | "AGE_10" | "AGE_12" | "AGE_14" | "AGE_16" | "AGE_18")[];
            decades?: boolean;
            direction?: boolean;
            genreRequired?: boolean;
            genres?: components["schemas"]["EntertainmentDiscoverGenre"][];
            orders?: ("POPULARITY" | "RATING" | "RELEASE" | "TITLE" | "RELEVANCE")[];
            platforms?: ("PC" | "PLAYSTATION_5" | "XBOX_SERIES" | "NINTENDO_SWITCH_2")[];
            rating?: boolean;
            runtime?: boolean;
            singleGenre?: boolean;
        };
        EntertainmentDiscoverGenre: {
            /** @enum {string} */
            id?: "ACTION" | "ADVENTURE" | "ANIMATION" | "BIOGRAPHY" | "COMEDY" | "COMICS" | "CRIME" | "DOCUMENTARY" | "DRAMA" | "FAMILY" | "FANTASY" | "FICTION" | "FIGHTING" | "HISTORY" | "HORROR" | "INDIE" | "MUSIC" | "MYSTERY" | "PLATFORM" | "POETRY" | "PUZZLE" | "RACING" | "ROMANCE" | "RPG" | "SCIENCE_FICTION" | "SHOOTER" | "SIMULATION" | "SPORTS" | "STRATEGY" | "THRILLER" | "WAR" | "WESTERN" | "OTHER";
            label?: string;
        };
        EntertainmentDiscoverResult: {
            hasMore?: boolean;
            items?: components["schemas"]["EntertainmentSearchItem"][];
            /** Format: int32 */
            page?: number;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentDiscoverSource: {
            capabilities?: components["schemas"]["EntertainmentDiscoverCapabilities"];
            message?: string;
            /** @enum {string} */
            status?: "OK" | "FAILED" | "UNAVAILABLE";
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentEpisodeGuide: {
            seasons?: components["schemas"]["EntertainmentGuideSeason"][];
        };
        EntertainmentEpisodeInput: {
            /** Format: int32 */
            episode: number;
            /** Format: int32 */
            season: number;
        };
        EntertainmentGameSessionInput: {
            /** Format: int32 */
            minutes: number;
            platform?: string;
            /** Format: date */
            playedOn?: string;
        };
        EntertainmentGuideEpisode: {
            /** Format: date */
            airDate?: string;
            /** Format: int32 */
            number?: number;
            released?: boolean;
            /** Format: int32 */
            runtimeMinutes?: number;
            title?: string;
        };
        EntertainmentGuideSeason: {
            episodes?: components["schemas"]["EntertainmentGuideEpisode"][];
            /** Format: int32 */
            number?: number;
        };
        EntertainmentHistoryRecord: {
            /** Format: int64 */
            cycleId?: number;
            /** Format: int32 */
            cycleNumber?: number;
            /** Format: int64 */
            cycleVersion?: number;
            /** Format: int64 */
            entryId?: number;
            item?: components["schemas"]["EntertainmentLibraryItem"];
            record?: components["schemas"]["EntertainmentConsumptionRecord"];
        };
        EntertainmentLastSession: {
            /** Format: int32 */
            minutes?: number;
            platform?: string;
            /** Format: date */
            playedOn?: string;
        };
        EntertainmentLibraryEntry: {
            awaitingRelease?: boolean;
            /** Format: date-time */
            createdAt?: string;
            cycle?: components["schemas"]["EntertainmentConsumptionCycle"];
            favorite?: boolean;
            /** Format: int64 */
            id?: number;
            item?: components["schemas"]["EntertainmentLibraryItem"];
            /** Format: date-time */
            lastActivityAt?: string;
            nextEpisode?: components["schemas"]["EpisodeRef"];
            /** Format: date-time */
            pinnedAt?: string;
            progress?: components["schemas"]["EntertainmentProgress"];
            /** Format: int32 */
            rating?: number;
            /** @enum {string} */
            status?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
            /** Format: int64 */
            version?: number;
        };
        EntertainmentLibraryEntryDetail: {
            cycles?: components["schemas"]["EntertainmentConsumptionCycle"][];
            entry?: components["schemas"]["EntertainmentLibraryEntry"];
            media?: components["schemas"]["MediaItemView"];
            records?: components["schemas"]["EntertainmentConsumptionRecord"][];
        };
        EntertainmentLibraryItem: {
            /** Format: int64 */
            id?: number;
            images?: components["schemas"]["ImageSet"];
            originalTitle?: string;
            /** Format: int32 */
            pageCount?: number;
            platforms?: string[];
            /** Format: date */
            releaseDate?: string;
            /** Format: int32 */
            releaseYear?: number;
            /** Format: int32 */
            runtimeMinutes?: number;
            title?: string;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentMarkEpisodes: {
            episodes: components["schemas"]["EntertainmentEpisodeInput"][];
            /** Format: date */
            watchedOn?: string;
        };
        EntertainmentPatchConsumptionCycle: {
            /** @enum {string} */
            completionType?: "MAIN" | "FULL";
            /** Format: date */
            finishedOn?: string;
            notes?: string;
            platform?: string;
            /** Format: int32 */
            rating?: number;
            /** Format: date */
            startedOn?: string;
            /** Format: int32 */
            totalPages?: number;
        };
        EntertainmentPatchLibraryEntry: {
            /** @enum {string} */
            completionType?: "MAIN" | "FULL";
            favorite?: boolean;
            pinned?: boolean;
            /** @enum {string} */
            status?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
        };
        EntertainmentPick: {
            /** Format: int32 */
            eligible?: number;
            entry?: components["schemas"]["EntertainmentLibraryEntry"];
            episode?: components["schemas"]["EpisodeRef"];
            /** Format: int32 */
            minutes?: number;
            reel?: components["schemas"]["EntertainmentLibraryItem"][];
            repeated?: boolean;
        };
        EntertainmentPickPool: {
            /** Format: int32 */
            eligible?: number;
            genres?: components["schemas"]["EntertainmentPickValueCount"][];
            platforms?: components["schemas"]["EntertainmentPickValueCount"][];
            preview?: components["schemas"]["EntertainmentLibraryItem"][];
            statuses?: components["schemas"]["EntertainmentPickStatusCount"][];
            types?: components["schemas"]["EntertainmentPickTypeCount"][];
        };
        EntertainmentPickStatusCount: {
            /** Format: int32 */
            count?: number;
            /** @enum {string} */
            status?: "PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED";
        };
        EntertainmentPickTypeCount: {
            /** Format: int32 */
            count?: number;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentPickValueCount: {
            /** Format: int32 */
            count?: number;
            value?: string;
        };
        EntertainmentProgress: {
            /** Format: int32 */
            currentPage?: number;
            /** Format: int32 */
            minutesPlayed?: number;
            /** Format: int32 */
            pagesRead?: number;
            /** Format: int32 */
            percent?: number;
            /** Format: int32 */
            releasedEpisodes?: number;
            /** Format: int32 */
            totalEpisodes?: number;
            /** Format: int32 */
            totalPages?: number;
            watched?: boolean;
            /** Format: int32 */
            watchedEpisodes?: number;
        };
        EntertainmentQuote: {
            /** Format: int64 */
            cycleId?: number;
            /** Format: int32 */
            cycleNumber?: number;
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            page?: number;
            /** Format: date */
            quotedOn?: string;
            text?: string;
            /** Format: int64 */
            version?: number;
        };
        EntertainmentQuoteInput: {
            /** Format: int32 */
            page?: number;
            /** Format: date */
            quotedOn?: string;
            text: string;
        };
        EntertainmentReadingSessionInput: {
            /** Format: int32 */
            endPage: number;
            /** Format: date */
            readOn?: string;
            /** Format: int32 */
            startPage: number;
        };
        EntertainmentRedateRecord: {
            /** Format: date */
            occurredOn: string;
        };
        EntertainmentRelated: {
            trailers?: components["schemas"]["EntertainmentTrailer"][];
            works?: components["schemas"]["EntertainmentRelatedWork"][];
        };
        EntertainmentRelatedWork: {
            current?: boolean;
            item?: components["schemas"]["EntertainmentSearchItem"];
            /** @enum {string} */
            relation?: "FRANCHISE" | "PREVIOUS_SEASON" | "NEXT_SEASON" | "ANIME_MOVIE" | "RECOMMENDATION";
        };
        EntertainmentReleaseCalendar: {
            events?: components["schemas"]["EntertainmentReleaseEvent"][];
            failedTypes?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
        };
        EntertainmentReleaseEvent: {
            entry?: components["schemas"]["EntertainmentLibraryEntry"];
            release?: components["schemas"]["ReleaseInfo"];
        };
        EntertainmentSearchGroup: {
            items?: components["schemas"]["EntertainmentSearchItem"][];
            message?: string;
            /** @enum {string} */
            status?: "OK" | "FAILED" | "UNAVAILABLE";
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentSearchItem: {
            authors?: string[];
            entry?: components["schemas"]["EntertainmentLibraryEntry"];
            externalRating?: number;
            images?: components["schemas"]["ImageSet"];
            originalTitle?: string;
            ref?: components["schemas"]["ExternalRef"];
            /** Format: int32 */
            releaseYear?: number;
            sourceUrl?: string;
            title?: string;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentSearchResult: {
            groups?: components["schemas"]["EntertainmentSearchGroup"][];
        };
        EntertainmentStoreLink: {
            /** @enum {string} */
            store?: "STEAM" | "EPIC_GAMES" | "GOG" | "PLAYSTATION" | "XBOX" | "MICROSOFT" | "NINTENDO" | "APP_STORE" | "GOOGLE_PLAY" | "META_QUEST";
            url?: string;
        };
        EntertainmentSummary: {
            activity?: components["schemas"]["EntertainmentActivity"][];
            /** Format: int32 */
            backlog?: number;
            backlogTimeline?: components["schemas"]["EntertainmentSummaryBacklogPoint"][];
            completedByType?: components["schemas"]["EntertainmentSummaryTypeCount"][];
            continueItems?: components["schemas"]["EntertainmentContinueItem"][];
            /** Format: date */
            from?: string;
            genres?: components["schemas"]["EntertainmentSummaryGenreCount"][];
            /** Format: int32 */
            inProgress?: number;
            indicators?: components["schemas"]["EntertainmentSummaryIndicators"];
            /** @enum {string} */
            period?: "MONTH" | "YEAR" | "ALL";
            previous?: components["schemas"]["EntertainmentSummaryComparison"];
            ratings?: components["schemas"]["EntertainmentSummaryRatingCount"][];
            revisited?: components["schemas"]["EntertainmentSummaryRevisited"][];
            timeline?: components["schemas"]["EntertainmentSummaryPoint"][];
            /** Format: date */
            to?: string;
            upcoming?: components["schemas"]["EntertainmentUpcoming"][];
        };
        EntertainmentSummaryBacklogPoint: {
            /** Format: int32 */
            planned?: number;
            /** Format: date */
            start?: string;
        };
        EntertainmentSummaryComparison: {
            /** Format: date */
            from?: string;
            indicators?: components["schemas"]["EntertainmentSummaryIndicators"];
            /** Format: date */
            to?: string;
        };
        EntertainmentSummaryGenreCount: {
            /** Format: int32 */
            entries?: number;
            /** @enum {string} */
            genre?: "ACTION" | "ADVENTURE" | "ANIMATION" | "BIOGRAPHY" | "COMEDY" | "COMICS" | "CRIME" | "DOCUMENTARY" | "DRAMA" | "FAMILY" | "FANTASY" | "FICTION" | "FIGHTING" | "HISTORY" | "HORROR" | "INDIE" | "MUSIC" | "MYSTERY" | "PLATFORM" | "POETRY" | "PUZZLE" | "RACING" | "ROMANCE" | "RPG" | "SCIENCE_FICTION" | "SHOOTER" | "SIMULATION" | "SPORTS" | "STRATEGY" | "THRILLER" | "WAR" | "WESTERN" | "OTHER";
            label?: string;
        };
        EntertainmentSummaryIndicators: {
            averageRating?: number;
            /** Format: int32 */
            completed?: number;
            /** Format: int32 */
            completionRate?: number;
            /** Format: int32 */
            dropped?: number;
            /** Format: int32 */
            episodes?: number;
            /** Format: int64 */
            pagesRead?: number;
            /** Format: int64 */
            playedMinutes?: number;
            /** Format: int32 */
            rated?: number;
            /** Format: int64 */
            watchedMinutes?: number;
        };
        EntertainmentSummaryPoint: {
            /** Format: int32 */
            completed?: number;
            /** Format: int32 */
            episodes?: number;
            /** Format: int64 */
            pagesRead?: number;
            /** Format: int64 */
            playedMinutes?: number;
            /** Format: date */
            start?: string;
            /** Format: int64 */
            watchedMinutes?: number;
        };
        EntertainmentSummaryRatingCount: {
            /** Format: int32 */
            count?: number;
            /** Format: int32 */
            rating?: number;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentSummaryRevisited: {
            /** Format: int32 */
            cycles?: number;
            /** Format: int64 */
            entryId?: number;
            item?: components["schemas"]["EntertainmentLibraryItem"];
        };
        EntertainmentSummaryTypeCount: {
            /** Format: int32 */
            count?: number;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        EntertainmentTimeToBeat: {
            /** Format: int32 */
            completionMinutes?: number | null;
            /** Format: int32 */
            mainStoryMinutes?: number | null;
        };
        EntertainmentTrailer: {
            title?: string;
            url?: string;
        };
        EntertainmentUpcoming: {
            /** Format: date */
            date?: string;
            /** Format: int64 */
            entryId?: number;
            episode?: components["schemas"]["EpisodeRef"];
            item?: components["schemas"]["EntertainmentLibraryItem"];
        };
        EntertainmentWatchInput: {
            /** Format: date */
            watchedOn?: string;
        };
        EntertainmentWatchOffer: {
            /** @enum {string} */
            kind?: "SUBSCRIPTION" | "FREE" | "ADS" | "RENT" | "BUY";
            providers?: string[];
        };
        EntertainmentWatchProviders: {
            offers?: components["schemas"]["EntertainmentWatchOffer"][];
            url?: string | null;
        };
        EntryDTO: {
            amount?: number;
            /** Format: date-time */
            createdAt?: string;
            description?: string;
            /** Format: date */
            entryDate?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            investmentId?: number;
            isRecurring?: boolean;
            /** @enum {string} */
            kind?: "STANDARD" | "INVESTMENT_TRANSFER" | "INVESTMENT_INCOME";
            /** Format: int64 */
            parentEntryId?: number;
            /** Format: date */
            recurrenceEndDate?: string;
            /** @enum {string} */
            recurrencePattern?: "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMIANNUALLY" | "YEARLY";
            /** Format: int64 */
            tagId?: number;
            /** Format: date-time */
            updatedAt?: string;
            /** Format: int64 */
            version?: number;
        };
        EpisodeRef: {
            /** Format: int32 */
            episode?: number;
            /** Format: int32 */
            season?: number;
        };
        Execution: {
            completed?: boolean;
            /** Format: int64 */
            version: number;
        };
        ExternalRef: {
            externalId?: string;
            provider?: string;
        };
        FavoriteChange: {
            favorite?: boolean;
            /** Format: int64 */
            version?: number;
        };
        Finance: {
            /** Format: int64 */
            automaticEntries?: number;
            categories?: components["schemas"]["Category"][];
            current?: components["schemas"]["Money"];
            days?: components["schemas"]["MoneyDay"][];
            period?: components["schemas"]["Period"];
            previous?: components["schemas"]["Money"];
        };
        FinancialEntryInput: {
            amount: number;
            description?: string;
            /** Format: date */
            entryDate: string;
            isRecurring: boolean;
            /** Format: date */
            recurrenceEndDate?: string;
            /** @enum {string} */
            recurrencePattern?: "DAILY" | "WEEKLY" | "BIWEEKLY" | "MONTHLY" | "QUARTERLY" | "SEMIANNUALLY" | "YEARLY";
            /** Format: int64 */
            tagId: number;
        };
        GoalAttentionItem: {
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            goalId?: number;
            goalTitle?: string;
            /** Format: int64 */
            habitId?: number;
            habitName?: string;
            kind?: string;
            /** Format: date */
            lastMissedDate?: string;
            /** Format: int64 */
            milestoneId?: number;
            milestoneTitle?: string;
            /** Format: int32 */
            missedCount?: number;
        };
        GoalConsistencyItem: {
            category?: string;
            /** Format: int64 */
            completed?: number;
            /** Format: int64 */
            expected?: number;
            /** Format: int64 */
            goalId?: number;
            icon?: string;
            /** Format: double */
            rate?: number;
            title?: string;
        };
        GoalDeletion: {
            /** Format: int64 */
            deletedMilestonesCount?: number;
            /** Format: int64 */
            detachedHabitsCount?: number;
            /** Format: int64 */
            detachedTasksCount?: number;
            /** Format: int64 */
            id?: number;
        };
        GoalHabitView: {
            /** Format: date */
            archivedOn?: string;
            /** Format: int64 */
            completed?: number;
            /** Format: int32 */
            currentStreak?: number;
            /** Format: int64 */
            expected?: number;
            /** Format: int64 */
            goalId?: number;
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            longestStreak?: number;
            /** Format: int64 */
            milestoneId?: number;
            name?: string;
            /** Format: time-local */
            startTime?: string;
            /** Format: int64 */
            version?: number;
            weekdays?: number[];
            /** Format: int32 */
            weeklyTarget?: number;
        };
        GoalSummaryResponse: {
            attention?: components["schemas"]["GoalAttentionItem"][];
            /** Format: int32 */
            attentionDays?: number;
            consistency?: components["schemas"]["GoalConsistencyItem"][];
            /** Format: int64 */
            goalId?: number;
            timezone?: string;
            weeklyPulse?: components["schemas"]["GoalWeeklyPulse"];
            /** Format: int32 */
            windowDays?: number;
        };
        GoalTreeNode: {
            category?: string;
            /** Format: int64 */
            completedMilestones?: number;
            completionCriteria?: string;
            /** Format: int64 */
            consistencyCompleted?: number;
            /** Format: int64 */
            consistencyExpected?: number;
            /** Format: double */
            consistencyRate?: number;
            description?: string;
            /** Format: date */
            dueDate?: string;
            habits?: components["schemas"]["GoalHabitView"][];
            icon?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            linkedHabitsCount?: number;
            /** Format: int64 */
            linkedTasksCount?: number;
            milestones?: components["schemas"]["MilestoneTreeNode"][];
            /** Format: int64 */
            nonCancelledMilestones?: number;
            /** Format: int32 */
            position?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        GoalTreeResponse: {
            goals?: components["schemas"]["GoalTreeNode"][];
            timezone?: string;
            /** Format: int32 */
            windowDays?: number;
        };
        GoalView: {
            category?: string;
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            icon?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            position?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        GoalWeeklyPulse: {
            /** Format: int64 */
            activeGoals?: number;
            /** Format: int64 */
            concludedMilestones?: number;
            /** Format: int64 */
            habitCompleted?: number;
            /** Format: int64 */
            habitExpected?: number;
            /** Format: double */
            habitRate?: number;
            /** Format: int64 */
            inProgressMilestones?: number;
            /** Format: date */
            weekEnd?: string;
            /** Format: date */
            weekStart?: string;
        };
        Habit: {
            /** Format: date */
            archivedOn?: string;
            /** Format: int64 */
            completed?: number;
            /** Format: date */
            createdOn?: string;
            /** Format: int32 */
            currentStreak?: number;
            days?: components["schemas"]["Day"][];
            /** Format: date */
            endDate?: string;
            /** Format: int64 */
            expected?: number;
            goal?: components["schemas"]["HabitGoalRef"];
            /** Format: int64 */
            id?: number;
            /** Format: int32 */
            longestStreak?: number;
            milestone?: components["schemas"]["HabitMilestoneRef"];
            name?: string;
            pauses?: components["schemas"]["Pause"][];
            /** Format: int64 */
            previousCompleted?: number;
            /** Format: int64 */
            previousExpected?: number;
            schedules?: components["schemas"]["Schedule"][];
            /** Format: date */
            startDate?: string;
            /** Format: time-local */
            startTime?: string;
            /** Format: int64 */
            version?: number;
        };
        HabitGoalRef: {
            /** Format: int64 */
            id?: number;
            title?: string;
        };
        HabitInput: {
            /** Format: date */
            endDate?: string;
            /** Format: int64 */
            goalId?: number;
            /** Format: int64 */
            milestoneId?: number;
            name: string;
            /** Format: date */
            startDate: string;
            /** Format: time-local */
            startTime?: string;
            weekdays?: number[];
            /** Format: int32 */
            weeklyTarget?: number;
        };
        HabitMilestoneRef: {
            /** Format: int64 */
            id?: number;
            title?: string;
        };
        HabitOccurrence: {
            /** Format: date */
            date?: string;
            goal?: components["schemas"]["HabitGoalRef"];
            /** Format: int64 */
            habitId?: number;
            milestone?: components["schemas"]["HabitMilestoneRef"];
            name?: string;
            /** Format: time-local */
            startTime?: string;
            state?: string;
            /** Format: int64 */
            version?: number;
            /** Format: int32 */
            weekDone?: number;
            /** Format: int32 */
            weeklyTarget?: number;
        };
        HabitSummary: {
            /** Format: int64 */
            completed?: number;
            /** Format: date */
            coverageFrom?: string;
            days?: components["schemas"]["DayCount"][];
            /** Format: int64 */
            expected?: number;
            habits?: components["schemas"]["Habit"][];
            period?: components["schemas"]["Period"];
            /** Format: int64 */
            previousCompleted?: number;
            previousDays?: components["schemas"]["DayCount"][];
            /** Format: int64 */
            previousExpected?: number;
        };
        HealthCatalogExercise: {
            animationUrl?: string;
            attribution?: components["schemas"]["HealthExerciseAttribution"];
            /** @enum {string} */
            equipment?: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BAND" | "BODYWEIGHT" | "OTHER";
            /** Format: int64 */
            id?: number;
            name?: string;
            posterUrl?: string;
            /** @enum {string} */
            primaryMuscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            secondaryMuscles?: ("CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE")[];
            steps?: string[];
            tips?: string[];
        };
        HealthCurrentWorkoutSession: {
            session?: components["schemas"]["HealthWorkoutSession"];
        };
        HealthCustomExercise: {
            endPhoto?: components["schemas"]["HealthExercisePhoto"];
            /** @enum {string} */
            equipment?: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BAND" | "BODYWEIGHT" | "OTHER";
            /** Format: int64 */
            id?: number;
            link?: string;
            name?: string;
            note?: string;
            /** @enum {string} */
            primaryMuscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            secondaryMuscles?: ("CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE")[];
            startPhoto?: components["schemas"]["HealthExercisePhoto"];
            /** Format: int64 */
            version?: number;
        };
        HealthCustomFood: {
            /** Format: int64 */
            id?: number;
            name?: string;
            nutrition?: components["schemas"]["HealthNutrition"];
            portion?: string;
            /** Format: int64 */
            version?: number;
        };
        HealthCustomFoodInput: {
            name: string;
            nutrition: components["schemas"]["HealthNutritionInput"];
            portion: string;
        };
        HealthDailyGoal: {
            /** Format: int32 */
            carbsG?: number;
            /** Format: int32 */
            fatG?: number;
            /** Format: int32 */
            fiberG?: number;
            /** Format: int32 */
            kcal?: number;
            /** Format: int32 */
            proteinG?: number;
            /** Format: date */
            startsOn?: string;
            /** Format: int32 */
            waterMl?: number;
        };
        HealthDayPlanInput: {
            /** Format: int64 */
            planId?: number;
        };
        HealthDayProgress: {
            /** Format: int32 */
            proteinPercent?: number;
            /** Format: int32 */
            scorePercent?: number;
            /** Format: int32 */
            waterPercent?: number;
            /** Format: int32 */
            workoutPercent?: number;
        };
        HealthDayWorkout: {
            name?: string;
            /** Format: int64 */
            sessionId?: number;
            /** @enum {string} */
            status?: "IN_PROGRESS" | "FINISHED";
            totals?: components["schemas"]["HealthWorkoutTotals"];
        };
        HealthDietDay: {
            attributions?: components["schemas"]["HealthFoodAttribution"][];
            /** Format: date */
            date?: string;
            goal?: components["schemas"]["HealthDailyGoal"];
            intake?: components["schemas"]["HealthIntake"];
            meals?: components["schemas"]["HealthDietDayMeal"][];
            plan?: components["schemas"]["HealthDietDayPlan"];
            /** Format: int64 */
            version?: number;
            water?: components["schemas"]["HealthWater"];
        };
        HealthDietDayMeal: {
            adjusted?: boolean;
            /** Format: time-local */
            endsAt?: string;
            intake?: components["schemas"]["HealthIntake"];
            items?: components["schemas"]["HealthDietItem"][];
            /** @enum {string} */
            meal?: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
            /** @enum {string} */
            status?: "PENDING" | "EATEN" | "SKIPPED";
            /** Format: int64 */
            version?: number;
        };
        HealthDietDayPlan: {
            chosen?: boolean;
            /** Format: int64 */
            id?: number;
            name?: string;
        };
        HealthDietItem: {
            baseAmount?: number;
            baseNutrition?: components["schemas"]["HealthNutrition"];
            brand?: string;
            /** Format: int64 */
            id?: number;
            missing?: ("PROTEIN" | "CARBS" | "FAT" | "FIBER")[];
            name?: string;
            nutrition?: components["schemas"]["HealthNutrition"];
            /** Format: int64 */
            originId?: number;
            photo?: components["schemas"]["HealthMealPhoto"];
            portion?: string;
            portionAmount?: number;
            quantity?: number;
            /** @enum {string} */
            source?: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS" | "SAVED_MEAL" | "QUICK";
            /** @enum {string} */
            unit?: "G" | "ML" | "PORTION";
        };
        HealthDietItemInput: {
            /** Format: int64 */
            itemId?: number;
            name?: string;
            nutrition?: components["schemas"]["HealthNutritionInput"];
            /** Format: int64 */
            originId?: number;
            portion?: string;
            quantity?: number;
            /** @enum {string} */
            source?: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS" | "SAVED_MEAL" | "QUICK";
        };
        HealthDietMealInput: {
            items: components["schemas"]["HealthDietItemInput"][];
        };
        HealthDropPlan: {
            /** Format: int32 */
            drops?: number;
            /** @enum {string} */
            sets?: "LAST" | "ALL";
        };
        HealthDropPlanInput: {
            /** Format: int32 */
            drops: number;
            /** @enum {string} */
            sets: "LAST" | "ALL";
        };
        HealthEvolution: {
            average?: components["schemas"]["HealthIntakeAverage"];
            /** Format: date */
            endDate?: string;
            exercises?: components["schemas"]["HealthExerciseProgress"][];
            goals?: components["schemas"]["HealthDailyGoal"][];
            muscles?: components["schemas"]["HealthMuscleVolume"][];
            points?: components["schemas"]["HealthEvolutionPoint"][];
            records?: components["schemas"]["HealthRecordPoint"][];
            sessions?: components["schemas"]["HealthSessionPoint"][];
            /** Format: date */
            startDate?: string;
            weight?: components["schemas"]["HealthWeightEvolution"];
        };
        HealthEvolutionPoint: {
            /** Format: date */
            date?: string;
            /** Format: int32 */
            goalKcal?: number;
            intake?: components["schemas"]["HealthIntake"];
            trendKg?: number;
            volumeKg?: number;
            /** Format: int32 */
            waterMl?: number;
            weightKg?: number;
        };
        HealthExerciseAttribution: {
            author?: string;
            changes?: string;
            license?: string;
            licenseUrl?: string;
            title?: string;
            url?: string;
        };
        HealthExerciseBest: {
            estimatedOneRepMaxKg?: number;
            weightKg?: number;
        };
        HealthExerciseChoice: {
            /** Format: int64 */
            id: number;
            /** @enum {string} */
            source: "CATALOG" | "CUSTOM";
        };
        HealthExerciseInput: {
            /** @enum {string} */
            equipment: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BAND" | "BODYWEIGHT" | "OTHER";
            link?: string;
            name: string;
            note?: string;
            /** @enum {string} */
            primaryMuscle: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            secondaryMuscles?: ("CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE")[];
        };
        HealthExerciseLastSession: {
            /** Format: int64 */
            sessionId?: number;
            sets?: components["schemas"]["HealthExerciseLastSet"][];
            /** Format: date-time */
            startedAt?: string;
        };
        HealthExerciseLastSet: {
            drops?: components["schemas"]["HealthSetDrop"][];
            /** Format: int32 */
            reps?: number;
            /** Format: int32 */
            rir?: number;
            /** @enum {string} */
            type?: "WARMUP" | "WORKING" | "FAILURE";
            weightKg?: number;
        };
        HealthExerciseNote: {
            text?: string;
            /** Format: int64 */
            version?: number;
        };
        HealthExerciseNoteInput: {
            note?: string;
        };
        HealthExercisePhoto: {
            contentType?: string;
            /** Format: date-time */
            expiresAt?: string;
            url?: string;
        };
        HealthExercisePoint: {
            /** Format: date */
            date?: string;
            estimatedOneRepMaxKg?: number;
            /** Format: int64 */
            sessionId?: number;
            sets?: components["schemas"]["HealthSetPoint"][];
            volumeKg?: number;
            weightKg?: number;
        };
        HealthExerciseProgress: {
            best?: components["schemas"]["HealthExerciseBest"];
            exercise?: components["schemas"]["HealthExerciseSummary"];
            sessions?: components["schemas"]["HealthExercisePoint"][];
        };
        HealthExerciseSummary: {
            /** @enum {string} */
            equipment?: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BAND" | "BODYWEIGHT" | "OTHER";
            /** Format: int64 */
            id?: number;
            name?: string;
            /** @enum {string} */
            primaryMuscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            secondaryMuscles?: ("CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE")[];
            /** @enum {string} */
            source?: "CATALOG" | "CUSTOM";
            thumbnailUrl?: string;
        };
        HealthFood: {
            barcode?: string;
            baseAmount?: number;
            brand?: string;
            /** Format: int64 */
            id?: number;
            name?: string;
            nutrition?: components["schemas"]["HealthNutrition"];
            portions?: components["schemas"]["HealthFoodPortion"][];
            /** @enum {string} */
            source?: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS";
            /** @enum {string} */
            unit?: "G" | "ML" | "PORTION";
        };
        HealthFoodAttribution: {
            author?: string;
            changes?: string;
            license?: string;
            licenseUrl?: string;
            /** @enum {string} */
            source?: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS";
            title?: string;
            url?: string;
        };
        HealthFoodPortion: {
            amount?: number;
            name?: string;
            /** @enum {string} */
            origin?: "ANVISA" | "ORIENS" | "OPEN_FOOD_FACTS" | "OWN";
        };
        HealthFoodSearch: {
            attributions?: components["schemas"]["HealthFoodAttribution"][];
            foods?: components["schemas"]["HealthFood"][];
            meals?: components["schemas"]["HealthSavedMeal"][];
            notice?: string;
            partial?: boolean;
        };
        HealthIntake: {
            missing?: ("PROTEIN" | "CARBS" | "FAT" | "FIBER")[];
            nutrition?: components["schemas"]["HealthNutrition"];
        };
        HealthIntakeAverage: {
            /** Format: int32 */
            days?: number;
            /** Format: int32 */
            loggedDays?: number;
            missing?: ("PROTEIN" | "CARBS" | "FAT" | "FIBER")[];
            nutrition?: components["schemas"]["HealthNutrition"];
        };
        HealthLoadSuggestion: {
            /** @enum {string} */
            outcome?: "PROGRESS" | "HOLD" | "NO_HISTORY";
            reason?: components["schemas"]["HealthSuggestionReason"];
            sets?: components["schemas"]["HealthSuggestedSet"][];
        };
        HealthMealPhoto: {
            contentType?: string;
            /** Format: date-time */
            expiresAt?: string;
            url?: string;
        };
        HealthMealPlan: {
            attributions?: components["schemas"]["HealthFoodAttribution"][];
            /** Format: int64 */
            id?: number;
            intake?: components["schemas"]["HealthIntake"];
            meals?: components["schemas"]["HealthMealPlanMeal"][];
            name?: string;
            /** Format: int64 */
            version?: number;
            weekdays?: number[];
        };
        HealthMealPlanInput: {
            meals: components["schemas"]["HealthMealPlanMealInput"][];
            name: string;
            weekdays?: number[];
        };
        HealthMealPlanMeal: {
            /** Format: time-local */
            endsAt?: string;
            intake?: components["schemas"]["HealthIntake"];
            items?: components["schemas"]["HealthDietItem"][];
            /** @enum {string} */
            meal?: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
        };
        HealthMealPlanMealInput: {
            items: components["schemas"]["HealthDietItemInput"][];
            /** @enum {string} */
            meal: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
        };
        HealthMealStatusInput: {
            /** @enum {string} */
            status: "PENDING" | "EATEN" | "SKIPPED";
        };
        HealthMuscleRecovery: {
            /** @enum {string} */
            band?: "FATIGUED" | "RECOVERING" | "READY";
            /** @enum {string} */
            muscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            recoveryPercent?: number;
            session?: components["schemas"]["HealthMuscleSessionLoad"];
        };
        HealthMuscleSessionLoad: {
            equivalentSets?: number;
            /** Format: int64 */
            sessionId?: number;
            sessionName?: string;
            /** Format: date-time */
            trainedAt?: string;
            windowHours?: number;
        };
        HealthMuscleVolume: {
            equivalentSets?: number;
            /** @enum {string} */
            muscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
            /** Format: int32 */
            primarySets?: number;
        };
        HealthNextWorkout: {
            /** Format: date */
            day?: string;
            /** Format: int64 */
            workoutId?: number;
        };
        HealthNextWorkoutSummary: {
            /** Format: date */
            day?: string;
            /** Format: int32 */
            exercises?: number;
            name?: string;
            /** Format: int64 */
            routineId?: number;
            /** Format: int32 */
            sets?: number;
            /** Format: int64 */
            workoutId?: number;
        };
        HealthNutrition: {
            carbsG?: number;
            fatG?: number;
            fiberG?: number;
            kcal?: number;
            proteinG?: number;
        };
        HealthNutritionInput: {
            carbsG?: number;
            fatG?: number;
            fiberG?: number;
            kcal: number;
            proteinG?: number;
        };
        HealthPendingMeal: {
            /** Format: time-local */
            endsAt?: string;
            intake?: components["schemas"]["HealthIntake"];
            /** @enum {string} */
            meal?: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
        };
        HealthPendingMeals: {
            /** Format: int32 */
            count?: number;
            days?: components["schemas"]["HealthPendingMealsDay"][];
        };
        HealthPendingMealsDay: {
            /** Format: date */
            date?: string;
            meals?: components["schemas"]["HealthPendingMeal"][];
        };
        HealthPhysicalProfile: {
            /** @enum {string} */
            activityLevel?: "SEDENTARY" | "LIGHT" | "MODERATE" | "HIGH";
            /** Format: date */
            birthDate?: string;
            /** @enum {string} */
            goal?: "LOSE" | "MAINTAIN" | "GAIN";
            /** Format: int32 */
            heightCm?: number;
            /** Format: int32 */
            manualKcal?: number;
            /** @enum {string} */
            sex?: "FEMALE" | "MALE";
            targetWeightKg?: number;
            weeklyPaceKg?: number;
        };
        HealthPlan: {
            /** Format: date */
            calculatedOn?: string;
            /** Format: int32 */
            carbsG?: number;
            expectedWeeklyChangeKg?: number;
            /** Format: int32 */
            expenditureKcal?: number;
            /** Format: int32 */
            fatG?: number;
            /** Format: int32 */
            fiberG?: number;
            /** Format: int32 */
            kcal?: number;
            minimumApplied?: boolean;
            /** Format: int32 */
            proteinG?: number;
            /** Format: int32 */
            suggestedKcal?: number;
            /** Format: int32 */
            waterMl?: number;
            /** Format: int32 */
            weeksToTarget?: number;
            weightKg?: number;
        };
        HealthProfile: {
            plan?: components["schemas"]["HealthPlan"];
            profile?: components["schemas"]["HealthPhysicalProfile"];
            /** @enum {string} */
            status?: "NOT_STARTED" | "DISMISSED" | "COMPLETE";
            /** Format: int64 */
            version?: number;
        };
        HealthProfileInput: {
            /** @enum {string} */
            activityLevel: "SEDENTARY" | "LIGHT" | "MODERATE" | "HIGH";
            /** Format: date */
            birthDate: string;
            /** @enum {string} */
            goal: "LOSE" | "MAINTAIN" | "GAIN";
            /** Format: int32 */
            heightCm: number;
            /** Format: int32 */
            manualKcal?: number;
            /** @enum {string} */
            sex: "FEMALE" | "MALE";
            targetWeightKg?: number;
            weeklyPaceKg?: number;
            weightKg?: number;
        };
        HealthProgression: {
            /** Format: int32 */
            minRir?: number;
            /** @enum {string} */
            rule?: "LINEAR" | "DOUBLE";
            stepKg?: number;
        };
        HealthProgressionInput: {
            /** Format: int32 */
            minRir?: number;
            /** @enum {string} */
            rule: "LINEAR" | "DOUBLE";
            stepKg?: number;
        };
        HealthPulseDay: {
            /** Format: date */
            date?: string;
            goal?: components["schemas"]["HealthDailyGoal"];
            intake?: components["schemas"]["HealthIntake"];
            progress?: components["schemas"]["HealthDayProgress"];
            trendKg?: number;
            /** Format: int32 */
            waterMl?: number;
            workouts?: components["schemas"]["HealthDayWorkout"][];
        };
        HealthRecentFoods: {
            attributions?: components["schemas"]["HealthFoodAttribution"][];
            foods?: components["schemas"]["HealthFood"][];
            meals?: components["schemas"]["HealthSavedMeal"][];
        };
        HealthRecordPoint: {
            /** Format: date */
            date?: string;
            /** Format: int64 */
            id?: number;
            record?: components["schemas"]["HealthWorkoutRecord"];
            /** Format: int64 */
            sessionId?: number;
            /** @enum {string} */
            source?: "CATALOG" | "CUSTOM";
        };
        HealthRecovery: {
            /** Format: date-time */
            calculatedAt?: string;
            muscles?: components["schemas"]["HealthMuscleRecovery"][];
        };
        HealthRoutine: {
            active?: boolean;
            /** Format: int64 */
            id?: number;
            /** @enum {string} */
            mode?: "SEQUENTIAL" | "FIXED_DAYS";
            name?: string;
            next?: components["schemas"]["HealthNextWorkout"];
            /** Format: int64 */
            version?: number;
            workouts?: components["schemas"]["HealthRoutineWorkout"][];
        };
        HealthRoutineExercise: {
            dropSet?: components["schemas"]["HealthDropPlan"];
            exercise?: components["schemas"]["HealthExerciseSummary"];
            last?: components["schemas"]["HealthExerciseLastSession"];
            note?: components["schemas"]["HealthExerciseNote"];
            progression?: components["schemas"]["HealthProgression"];
            /** Format: int32 */
            repsMax?: number;
            /** Format: int32 */
            repsMin?: number;
            /** Format: int32 */
            sets?: number;
            /** Format: int32 */
            superset?: number;
        };
        HealthRoutineExerciseInput: {
            dropSet?: components["schemas"]["HealthDropPlanInput"];
            exercise: components["schemas"]["HealthExerciseChoice"];
            progression?: components["schemas"]["HealthProgressionInput"];
            /** Format: int32 */
            repsMax: number;
            /** Format: int32 */
            repsMin: number;
            /** Format: int32 */
            sets: number;
            /** Format: int32 */
            superset?: number;
        };
        HealthRoutineInput: {
            /** @enum {string} */
            mode: "SEQUENTIAL" | "FIXED_DAYS";
            name: string;
            workouts: components["schemas"]["HealthRoutineWorkoutInput"][];
        };
        HealthRoutineTemplate: {
            key?: string;
            /** @enum {string} */
            mode?: "SEQUENTIAL" | "FIXED_DAYS";
            name?: string;
            workouts?: components["schemas"]["HealthRoutineTemplateWorkout"][];
        };
        HealthRoutineTemplateExercise: {
            exercise?: components["schemas"]["HealthExerciseSummary"];
            /** Format: int32 */
            repsMax?: number;
            /** Format: int32 */
            repsMin?: number;
            /** Format: int32 */
            sets?: number;
        };
        HealthRoutineTemplateWorkout: {
            exercises?: components["schemas"]["HealthRoutineTemplateExercise"][];
            name?: string;
            weekdays?: number[];
        };
        HealthRoutineWorkout: {
            exercises?: components["schemas"]["HealthRoutineExercise"][];
            /** Format: int64 */
            id?: number;
            /** Format: date-time */
            lastStartedAt?: string;
            name?: string;
            weekdays?: number[];
        };
        HealthRoutineWorkoutInput: {
            exercises?: components["schemas"]["HealthRoutineExerciseInput"][];
            /** Format: int64 */
            id?: number;
            name: string;
            weekdays?: number[];
        };
        HealthSavedMeal: {
            attributions?: components["schemas"]["HealthFoodAttribution"][];
            /** Format: int64 */
            id?: number;
            items?: components["schemas"]["HealthSavedMealItem"][];
            missing?: ("PROTEIN" | "CARBS" | "FAT" | "FIBER")[];
            name?: string;
            nutrition?: components["schemas"]["HealthNutrition"];
            photo?: components["schemas"]["HealthMealPhoto"];
            /** Format: int64 */
            version?: number;
        };
        HealthSavedMealInput: {
            items: components["schemas"]["HealthSavedMealItemInput"][];
            name: string;
        };
        HealthSavedMealItem: {
            baseAmount?: number;
            baseNutrition?: components["schemas"]["HealthNutrition"];
            brand?: string;
            /** Format: int64 */
            foodId?: number;
            name?: string;
            nutrition?: components["schemas"]["HealthNutrition"];
            portion?: string;
            portionAmount?: number;
            portions?: components["schemas"]["HealthFoodPortion"][];
            quantity?: number;
            /** @enum {string} */
            source?: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS";
            /** @enum {string} */
            unit?: "G" | "ML" | "PORTION";
        };
        HealthSavedMealItemInput: {
            /** Format: int64 */
            foodId: number;
            portion?: string;
            quantity: number;
            /** @enum {string} */
            source: "CUSTOM" | "TACO" | "OPEN_FOOD_FACTS";
        };
        HealthSessionArrangement: {
            exercises: components["schemas"]["HealthSessionExercisePlace"][];
        };
        HealthSessionExercise: {
            bestBefore?: components["schemas"]["HealthExerciseBest"];
            exercise?: components["schemas"]["HealthExerciseSummary"];
            /** Format: int64 */
            id?: number;
            last?: components["schemas"]["HealthExerciseLastSession"];
            note?: components["schemas"]["HealthExerciseNote"];
            progression?: components["schemas"]["HealthProgression"];
            /** Format: int32 */
            repsMax?: number;
            /** Format: int32 */
            repsMin?: number;
            sets?: components["schemas"]["HealthWorkoutSet"][];
            suggestion?: components["schemas"]["HealthLoadSuggestion"];
            /** Format: int32 */
            superset?: number;
        };
        HealthSessionExercisePlace: {
            /** Format: int64 */
            id: number;
            /** Format: int32 */
            superset?: number;
        };
        HealthSessionExerciseSwap: {
            exercise: components["schemas"]["HealthExerciseChoice"];
        };
        HealthSessionExercisesInput: {
            exercises: components["schemas"]["HealthExerciseChoice"][];
        };
        HealthSessionPoint: {
            /** Format: date */
            date?: string;
            /** Format: int32 */
            effectiveSets?: number;
            name?: string;
            /** Format: int64 */
            sessionId?: number;
            volumeKg?: number;
        };
        HealthSetDrop: {
            /** Format: int32 */
            reps?: number;
            weightKg?: number;
        };
        HealthSetDropInput: {
            /** Format: int32 */
            reps?: number;
            weightKg?: number;
        };
        HealthSetPoint: {
            drops?: components["schemas"]["HealthSetDrop"][];
            /** Format: int32 */
            reps?: number;
            weightKg?: number;
        };
        HealthSetRecord: {
            previousKg?: number;
            /** @enum {string} */
            type?: "FIRST" | "WEIGHT" | "ESTIMATED_ONE_REP_MAX";
            valueKg?: number;
        };
        HealthSuggestedSet: {
            /** Format: int32 */
            reps?: number;
            weightKg?: number;
        };
        HealthSuggestionReason: {
            /** @enum {string} */
            code?: "NO_HISTORY" | "MISSING_SETS" | "BELOW_TARGET" | "LOW_RIR" | "TARGET_REACHED" | "NO_LOAD";
            /** Format: int32 */
            doneSets?: number;
            /** Format: int32 */
            minRir?: number;
            /** Format: int32 */
            plannedSets?: number;
            setNumbers?: number[];
            /** Format: int32 */
            targetReps?: number;
        };
        HealthSummary: {
            average?: components["schemas"]["HealthIntakeAverage"];
            /** Format: date */
            date?: string;
            days?: components["schemas"]["HealthPulseDay"][];
            latestWeight?: components["schemas"]["HealthWeight"];
            nextWorkout?: components["schemas"]["HealthNextWorkoutSummary"];
            recovery?: components["schemas"]["HealthRecovery"];
            weeklyPace?: components["schemas"]["HealthWeeklyPace"];
        };
        HealthWater: {
            logs?: components["schemas"]["HealthWaterLog"][];
            /** Format: int32 */
            totalMl?: number;
        };
        HealthWaterInput: {
            /** Format: int32 */
            amountMl: number;
        };
        HealthWaterLog: {
            /** Format: int32 */
            amountMl?: number;
            /** Format: date-time */
            createdAt?: string;
            /** Format: date */
            day?: string;
            /** Format: int64 */
            id?: number;
        };
        HealthWeeklyPace: {
            changeKg?: number;
            /** @enum {string} */
            status?: "AVAILABLE" | "INSUFFICIENT_DATA";
        };
        HealthWeight: {
            /** Format: int64 */
            id?: number;
            note?: string;
            trendKg?: number;
            /** Format: int64 */
            version?: number;
            /** Format: date */
            weighedOn?: string;
            weightKg?: number;
        };
        HealthWeightEdit: {
            note?: string;
            weightKg: number;
        };
        HealthWeightEvolution: {
            changeKg?: number;
            latest?: components["schemas"]["HealthWeight"];
            weeklyPace?: components["schemas"]["HealthWeeklyPace"];
        };
        HealthWeightHistory: {
            /** Format: date */
            endDate?: string;
            latest?: components["schemas"]["HealthWeight"];
            /** Format: date */
            startDate?: string;
            weeklyPace?: components["schemas"]["HealthWeeklyPace"];
            weights?: components["schemas"]["HealthWeight"][];
        };
        HealthWeightInput: {
            note?: string;
            /** Format: date */
            weighedOn?: string;
            weightKg: number;
        };
        HealthWeightPreview: {
            previous?: components["schemas"]["HealthWeight"];
            trendKg?: number;
            /** Format: date */
            weighedOn?: string;
        };
        HealthWorkoutRecord: {
            estimatedOneRepMaxKg?: number;
            exerciseName?: string;
            record?: components["schemas"]["HealthSetRecord"];
            /** Format: int32 */
            reps?: number;
            weightKg?: number;
        };
        HealthWorkoutSession: {
            exercises?: components["schemas"]["HealthSessionExercise"][];
            /** Format: date-time */
            finishedAt?: string;
            /** Format: int64 */
            id?: number;
            name?: string;
            /** Format: int64 */
            routineId?: number;
            /** Format: date-time */
            startedAt?: string;
            /** @enum {string} */
            status?: "IN_PROGRESS" | "FINISHED";
            totals?: components["schemas"]["HealthWorkoutTotals"];
            /** Format: int64 */
            version?: number;
            /** Format: int64 */
            workoutId?: number;
        };
        HealthWorkoutSessionEnd: {
            /** @enum {string} */
            outcome?: "SAVED" | "DISCARDED";
            session?: components["schemas"]["HealthWorkoutSession"];
        };
        HealthWorkoutSessionInput: {
            /** Format: int64 */
            replacesSessionId?: number;
            /** Format: int64 */
            workoutId?: number;
        };
        HealthWorkoutSessionSummary: {
            /** Format: date-time */
            finishedAt?: string;
            /** Format: int64 */
            id?: number;
            name?: string;
            records?: components["schemas"]["HealthWorkoutRecord"][];
            /** Format: date-time */
            startedAt?: string;
            totals?: components["schemas"]["HealthWorkoutTotals"];
            /** Format: int64 */
            version?: number;
        };
        HealthWorkoutSet: {
            done?: boolean;
            drops?: components["schemas"]["HealthSetDrop"][];
            estimatedOneRepMaxKg?: number;
            /** Format: int64 */
            id?: number;
            record?: components["schemas"]["HealthSetRecord"];
            /** Format: int32 */
            reps?: number;
            /** Format: int32 */
            rir?: number;
            /** @enum {string} */
            type?: "WARMUP" | "WORKING" | "FAILURE";
            /** Format: int64 */
            version?: number;
            weightKg?: number;
        };
        HealthWorkoutSetInput: {
            done: boolean;
            drops?: components["schemas"]["HealthSetDropInput"][];
            /** Format: int32 */
            reps?: number;
            /** Format: int32 */
            rir?: number;
            /** @enum {string} */
            type: "WARMUP" | "WORKING" | "FAILURE";
            weightKg?: number;
        };
        HealthWorkoutTotals: {
            /** Format: int32 */
            doneSets?: number;
            /** Format: int32 */
            effectiveSets?: number;
            /** Format: int32 */
            totalSets?: number;
            volumeKg?: number;
        };
        ImageSet: {
            banner?: string;
            cover?: string;
            coverLarge?: string;
        };
        Investment: {
            /** @enum {string} */
            assetClass?: "FIXED_INCOME" | "STOCKS" | "REAL_ESTATE_FUNDS" | "OTHER";
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            lastValuation?: components["schemas"]["Valuation"];
            name?: string;
            position?: number;
            /** @enum {string} */
            positionStatus?: "VALUED" | "ESTIMATED" | "NEEDS_VALUATION" | "UNAVAILABLE";
            /** Format: int64 */
            version?: number;
        };
        InvestmentPatch: {
            /** @enum {string} */
            assetClass?: "FIXED_INCOME" | "STOCKS" | "REAL_ESTATE_FUNDS" | "OTHER";
            name?: string;
        };
        InvestmentSummary: {
            composition?: components["schemas"]["ClassTotal"][];
            /** Format: int64 */
            covered?: number;
            incomeReceived?: number;
            /** Format: int64 */
            investments?: number;
            netContributions?: number;
            total?: number;
        };
        JsonNode: unknown;
        KpiDTO: {
            kpis?: {
                [key: string]: components["schemas"]["KpiDataDTO"];
            };
        };
        KpiDataDTO: {
            additionalDescription?: string;
            /** Format: double */
            change?: number;
            description?: string;
            /** Format: int32 */
            value?: number;
        };
        LabelInput: {
            /** @enum {string} */
            color?: "RED" | "ORANGE" | "YELLOW" | "GREEN" | "BLUE" | "GRAY";
            name?: string;
        };
        LabelView: {
            /** @enum {string} */
            color?: "RED" | "ORANGE" | "YELLOW" | "GREEN" | "BLUE" | "GRAY";
            /** Format: int64 */
            id?: number;
            name?: string;
            /** Format: int64 */
            version?: number;
        };
        LinkInput: {
            name?: string;
            url?: string;
        };
        LinkView: {
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            name?: string;
            url?: string;
            /** Format: int64 */
            version?: number;
        };
        Location: {
            address?: string;
            /** Format: double */
            latitude?: number;
            /** Format: double */
            longitude?: number;
        };
        LoginRequest: {
            email: string;
            password: string;
        };
        McpAuthorizationRequest: {
            clientId?: string;
            clientName?: string;
            /** Format: date-time */
            expiresAt?: string;
            /** Format: uuid */
            id?: string;
            requestedScopes?: string[];
            /** Format: int64 */
            version?: number;
        };
        McpConnectionPatch: {
            allowStandaloneTasks?: boolean;
            allowedProjectIds?: number[];
            name?: string;
            scopes?: string[];
            /** Format: int64 */
            version?: number;
        };
        MediaItemView: {
            authors?: string[];
            bookOffer?: components["schemas"]["EntertainmentBookOffer"];
            description?: string;
            edition?: string;
            externalRating?: number;
            /** Format: date-time */
            fetchedAt?: string;
            genres?: string[];
            /** Format: int64 */
            id?: number;
            images?: components["schemas"]["ImageSet"];
            isbn?: string;
            originalTitle?: string;
            /** Format: int32 */
            pageCount?: number;
            platforms?: string[];
            ref?: components["schemas"]["ExternalRef"];
            /** Format: date */
            releaseDate?: string;
            /** Format: int32 */
            releaseYear?: number;
            /** Format: int32 */
            runtimeMinutes?: number;
            seasons?: components["schemas"]["SeasonInfo"][];
            sourceUrl?: string;
            stores?: components["schemas"]["EntertainmentStoreLink"][];
            timeToBeat?: components["schemas"]["EntertainmentTimeToBeat"];
            title?: string;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        MilestoneDeletion: {
            /** Format: int64 */
            detachedHabitsCount?: number;
            /** Format: int64 */
            detachedTasksCount?: number;
            /** Format: int64 */
            goalId?: number;
            /** Format: int64 */
            milestoneId?: number;
        };
        MilestoneTaskView: {
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            id?: number;
            /** Format: date */
            plannedDate?: string;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            /** Format: int64 */
            projectId?: number;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        MilestoneTreeNode: {
            /** Format: int64 */
            completedTasks?: number;
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            goalId?: number;
            habits?: components["schemas"]["GoalHabitView"][];
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            linkedHabitsCount?: number;
            /** Format: int64 */
            linkedTasksCount?: number;
            /** Format: int64 */
            nonCancelledTasks?: number;
            outOfGoalRange?: boolean;
            /** Format: int32 */
            position?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            tasks?: components["schemas"]["MilestoneTaskView"][];
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        MilestoneView: {
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            goalId?: number;
            /** Format: int64 */
            id?: number;
            outOfGoalRange?: boolean;
            /** Format: int32 */
            position?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        ModeChange: {
            /** @enum {string} */
            mode?: "SIMPLE" | "DEVELOPMENT";
            /** Format: int64 */
            version?: number;
        };
        Money: {
            /** Format: int64 */
            entries?: number;
            expenses?: number;
            income?: number;
            investmentTransfers?: number;
            result?: number;
        };
        MoneyDay: {
            /** Format: date */
            date?: string;
            expenses?: number;
            income?: number;
        };
        Movement: {
            amount?: number;
            /** Format: date-time */
            createdAt?: string;
            description?: string;
            /** Format: int64 */
            entryId?: number;
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            investmentId?: number;
            /** Format: date */
            occurredOn?: string;
            /** @enum {string} */
            type?: "CONTRIBUTION" | "WITHDRAWAL" | "INCOME";
            /** Format: int64 */
            version?: number;
        };
        MovementInput: {
            amount: number;
            description?: string;
            /** Format: date */
            occurredOn: string;
            /** @enum {string} */
            type: "CONTRIBUTION" | "WITHDRAWAL" | "INCOME";
        };
        NewObjective: {
            /** Format: date */
            dueDate?: string;
            title?: string;
        };
        NotificationDTO: {
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            message?: string;
            read?: boolean;
        };
        NotificationUpdateCountDTO: {
            /** Format: int32 */
            updatedCount?: number;
        };
        ObjectiveDeletion: {
            /** Format: int64 */
            detachedTaskCount?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
        };
        ObjectiveLink: {
            /** Format: int64 */
            id?: number;
            title?: string;
        };
        ObjectiveMutation: {
            objective?: components["schemas"]["ObjectiveView"];
            /** Format: int64 */
            projectVersion?: number;
        };
        ObjectiveView: {
            /** Format: int64 */
            cancelledTasks?: number;
            /** Format: int64 */
            completedTasks?: number;
            description?: string;
            /** Format: date */
            dueDate?: string;
            favorite?: boolean;
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            nonCancelledTasks?: number;
            /** Format: int32 */
            position?: number;
            /** Format: int64 */
            projectId?: number;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        OrderColumns: {
            columnIds?: number[];
            /** Format: int64 */
            projectVersion?: number;
        };
        OrderMilestones: {
            milestoneIds?: number[];
        };
        OverdueGroup: {
            /** Format: int64 */
            projectId?: number;
            title?: string;
            /** Format: int64 */
            total?: number;
        };
        PageConnection: {
            hasNext?: boolean;
            items?: components["schemas"]["Connection"][];
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int64 */
            totalElements?: number;
        };
        PageMapStringObject: {
            hasNext?: boolean;
            items?: {
                [key: string]: unknown;
            }[];
            /** Format: int32 */
            page?: number;
            /** Format: int32 */
            pageSize?: number;
            /** Format: int64 */
            totalElements?: number;
        };
        PageResponseEntertainmentCollection: {
            content?: components["schemas"]["EntertainmentCollection"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseEntertainmentHistoryRecord: {
            content?: components["schemas"]["EntertainmentHistoryRecord"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseEntertainmentLibraryEntry: {
            content?: components["schemas"]["EntertainmentLibraryEntry"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseEntertainmentQuote: {
            content?: components["schemas"]["EntertainmentQuote"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseEntryDTO: {
            content?: components["schemas"]["EntryDTO"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseHealthCustomFood: {
            content?: components["schemas"]["HealthCustomFood"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseHealthExerciseSummary: {
            content?: components["schemas"]["HealthExerciseSummary"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseHealthSavedMeal: {
            content?: components["schemas"]["HealthSavedMeal"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseHealthWorkoutSessionSummary: {
            content?: components["schemas"]["HealthWorkoutSessionSummary"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseInvestment: {
            content?: components["schemas"]["Investment"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseMovement: {
            content?: components["schemas"]["Movement"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseProjectView: {
            content?: components["schemas"]["ProjectView"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseSupportTicketView: {
            content?: components["schemas"]["SupportTicketView"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseTaskEvidence: {
            content?: components["schemas"]["TaskEvidence"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseTaskView: {
            content?: components["schemas"]["TaskView"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseUserView: {
            content?: components["schemas"]["UserView"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageResponseValuation: {
            content?: components["schemas"]["Valuation"][];
            empty?: boolean;
            first?: boolean;
            last?: boolean;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            numberOfElements?: number;
            pageable?: components["schemas"]["PageableView"];
            /** Format: int32 */
            size?: number;
            sort?: components["schemas"]["SortView"];
            /** Format: int64 */
            totalElements?: number;
            /** Format: int32 */
            totalPages?: number;
        };
        PageableView: {
            /** Format: int64 */
            offset?: number;
            /** Format: int32 */
            pageNumber?: number;
            /** Format: int32 */
            pageSize?: number;
            paged?: boolean;
            sort?: components["schemas"]["SortView"];
            unpaged?: boolean;
        };
        PatchColumn: {
            /** @enum {string} */
            kind?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            name?: string;
            /** Format: int64 */
            projectVersion?: number;
            /** Format: int64 */
            version?: number;
        };
        PatchGoal: {
            category?: string;
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            icon?: string;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        PatchMilestone: {
            completionCriteria?: string;
            description?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        PatchObjective: {
            description?: string;
            /** Format: date */
            dueDate?: string;
            favorite?: boolean;
            /** Format: date */
            startDate?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "PAUSED" | "CONCLUDED" | "CANCELLED";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        PatchProject: {
            color?: string;
            description?: string;
            descriptionDoc?: components["schemas"]["TaskDescriptionDocument"];
            favorite?: boolean;
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        PatchTask: {
            /** Format: int64 */
            beforeTaskId?: number;
            /** Format: int64 */
            columnId?: number;
            description?: string;
            descriptionDoc?: components["schemas"]["TaskDescriptionDocument"];
            /** Format: date */
            dueDate?: string;
            labelIds?: number[];
            location?: components["schemas"]["Location"];
            /** Format: int64 */
            milestoneId?: number;
            /** Format: int64 */
            objectiveId?: number;
            /** Format: date */
            plannedDate?: string;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            /** Format: int64 */
            projectId?: number;
            /** Format: int64 */
            projectVersion?: number;
            /** Format: time-local */
            startTime?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            /** Format: int64 */
            targetProjectVersion?: number;
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        Pause: {
            /** Format: date */
            endDate?: string;
            /** Format: date */
            startDate?: string;
        };
        PauseInput: {
            /** Format: date */
            endDate: string;
            /** Format: date */
            startDate: string;
            /** Format: int64 */
            version: number;
        };
        Period: {
            /** Format: date */
            endDate?: string;
            partial?: boolean;
            /** Format: date */
            previousEndDate?: string;
            /** Format: date */
            previousStartDate?: string;
            /** Format: date */
            startDate?: string;
            timezone?: string;
            /** Format: date */
            today?: string;
        };
        PhoneNumberChange: {
            phoneNumber?: string;
        };
        PlanCounts: {
            /** Format: int64 */
            completed?: number;
            /** Format: int64 */
            planned?: number;
        };
        Planning: {
            current?: components["schemas"]["PlanCounts"];
            /** Format: int64 */
            overdue?: number;
            overdueByProject?: components["schemas"]["OverdueGroup"][];
            period?: components["schemas"]["Period"];
            previous?: components["schemas"]["PlanCounts"];
        };
        PlanningCount: {
            /** Format: int64 */
            activeCount?: number;
            /** Format: int64 */
            completedCount?: number;
            /** Format: date */
            date?: string;
        };
        Preferences: {
            notifications?: boolean;
            sound?: boolean;
            taskView?: string;
            theme?: string;
        };
        ProfileImage: {
            profileImageUrl?: string;
        };
        ProjectActivityPage: {
            actor?: string;
            hasNext?: boolean;
            items?: components["schemas"]["ProjectActivityView"][];
            /** Format: int32 */
            page?: number;
        };
        ProjectActivityView: {
            /** Format: int64 */
            id?: number;
            /** @enum {string} */
            kind?: "PROJECT_CREATED" | "PROJECT_UPDATED" | "DESCRIPTION_UPDATED" | "COVER_UPDATED" | "OBJECTIVE_CREATED" | "OBJECTIVE_UPDATED" | "OBJECTIVE_REMOVED" | "TASK_CREATED" | "TASK_ADDED" | "TASK_MOVED" | "TASK_COMPLETED" | "TASK_REMOVED";
            /** Format: date-time */
            occurredAt?: string;
            /** Format: int64 */
            subjectId?: number;
            subjectTitle?: string;
        };
        ProjectChoice: {
            archived?: boolean;
            /** Format: int64 */
            id?: number;
            imageUrl?: string;
            title?: string;
        };
        ProjectLink: {
            archived?: boolean;
            /** Format: int64 */
            id?: number;
            imageUrl?: string;
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        ProjectSummary: {
            /** Format: int64 */
            cancelledTasks?: number;
            /** Format: int64 */
            completedObjectives?: number;
            /** Format: int64 */
            completedTasks?: number;
            /** Format: int64 */
            dueTodayTaskCount?: number;
            nextObjective?: components["schemas"]["ObjectiveView"];
            nextPlannedTask?: components["schemas"]["TaskView"];
            /** Format: int64 */
            nonCancelledTasks?: number;
            /** Format: int64 */
            overdueObjectiveCount?: number;
            /** Format: int64 */
            overdueTaskCount?: number;
            /** Format: int64 */
            plannedTodayCount?: number;
            /** Format: int64 */
            previousPlansCount?: number;
            /** Format: int64 */
            totalObjectives?: number;
            /** Format: int64 */
            totalTasks?: number;
        };
        ProjectTotals: {
            /** Format: int64 */
            activeProjects?: number;
            /** Format: int64 */
            archivedProjects?: number;
            /** Format: int64 */
            favoriteProjects?: number;
            /** Format: int64 */
            totalProjects?: number;
        };
        ProjectView: {
            archived?: boolean;
            color?: string;
            /** Format: int64 */
            defaultCompletedColumnId?: number;
            /** Format: int64 */
            defaultPendingColumnId?: number;
            description?: string;
            descriptionDoc?: components["schemas"]["TaskDescriptionDocument"];
            favorite?: boolean;
            /** Format: int64 */
            id?: number;
            imageUrl?: string;
            /** Format: date-time */
            lastAccessed?: string;
            /** @enum {string} */
            mode?: "SIMPLE" | "DEVELOPMENT";
            objectives?: components["schemas"]["ObjectiveView"][];
            summary?: components["schemas"]["ProjectSummary"];
            title?: string;
            /** Format: int64 */
            userId?: number;
            /** Format: int64 */
            version?: number;
        };
        RangeResponse: {
            /** Format: date */
            endDate?: string;
            /** Format: date */
            startDate?: string;
            tasks?: components["schemas"]["TaskView"][];
            timezone?: string;
        };
        RecentView: {
            imageUrl?: string;
            /** Format: int64 */
            resourceId?: number;
            title?: string;
            type?: string;
            /** Format: date-time */
            visitedAt?: string;
        };
        Register: {
            /** Format: email */
            email: string;
            name: string;
            password: string;
            phoneNumber?: string;
        };
        ReleaseInfo: {
            /** Format: date */
            date?: string;
            /** Format: int32 */
            episode?: number;
            images?: components["schemas"]["ImageSet"];
            ref?: components["schemas"]["ExternalRef"];
            /** Format: int32 */
            season?: number;
            title?: string;
            /** @enum {string} */
            type?: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        RemoveColumn: {
            /** Format: int64 */
            projectVersion?: number;
            /** Format: int64 */
            replacementCompletedColumnId?: number;
            /** Format: int64 */
            replacementPendingColumnId?: number;
            /** Format: int64 */
            targetColumnId?: number;
        };
        ResolveMediaItem: {
            externalId: string;
            provider: string;
            /** @enum {string} */
            type: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
        };
        Revoke: {
            /** Format: int64 */
            version?: number;
        };
        Schedule: {
            /** Format: date */
            endDate?: string;
            /** Format: date */
            startDate?: string;
            /** Format: time-local */
            startTime?: string;
            weekdays?: number[];
            /** Format: int32 */
            weeklyTarget?: number;
        };
        SeasonInfo: {
            /** Format: int32 */
            episodeCount?: number;
            /** Format: date */
            nextEpisodeDate?: string;
            /** Format: int32 */
            number?: number;
            /** Format: int32 */
            releasedCount?: number;
        };
        SidebarProject: {
            archived?: boolean;
            color?: string;
            favorite?: boolean;
            /** Format: int64 */
            id?: number;
            imageUrl?: string;
            /** Format: date-time */
            lastAccessed?: string;
            /** @enum {string} */
            mode?: "SIMPLE" | "DEVELOPMENT";
            title?: string;
            /** Format: int64 */
            version?: number;
        };
        SortView: {
            empty?: boolean;
            sorted?: boolean;
            unsorted?: boolean;
        };
        StatisticsDashboardDTO: {
            charts?: components["schemas"]["ChartDTO"];
            kpi?: components["schemas"]["KpiDTO"];
        };
        Streak: {
            /** Format: date */
            coverageFrom?: string;
            /** Format: int64 */
            days?: number;
            lowerBound?: boolean;
            /** Format: date */
            startDate?: string;
            /** Format: date */
            throughDate?: string;
            /** Format: date */
            today?: string;
        };
        SupportDashboardStatsDTO: {
            /** Format: double */
            averageResolutionTime?: number;
            /** Format: int64 */
            closedTickets?: number;
            /** Format: int64 */
            inProgressTickets?: number;
            /** Format: int64 */
            openTickets?: number;
            /** Format: int64 */
            totalTickets?: number;
        };
        SupportTicketDTO: {
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            message: string;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            /** @enum {string} */
            status?: "OPEN" | "IN_PROGRESS" | "CLOSED";
            subject: string;
            /** Format: date-time */
            updatedAt?: string;
            userEmail?: string;
        };
        SupportTicketView: {
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            message?: string;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            /** @enum {string} */
            status?: "OPEN" | "IN_PROGRESS" | "CLOSED";
            subject?: string;
            /** Format: date-time */
            updatedAt?: string;
            userEmail?: string;
        };
        TagDTO: {
            color: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            isDefault?: boolean;
            name: string;
        };
        TagView: {
            allowNegative?: boolean;
            color?: string;
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            isDefault?: boolean;
            name?: string;
            systemKey?: string;
            /** Format: int64 */
            userId?: number;
        };
        TaskCounts: {
            /** Format: int64 */
            cancelledTasks?: number;
            /** Format: int64 */
            completedTasks?: number;
            /** Format: int64 */
            nonCancelledTasks?: number;
            /** Format: int64 */
            totalTasks?: number;
        };
        TaskDeletion: {
            affectedProjectIds?: number[];
            /** Format: int64 */
            id?: number;
            /** Format: date */
            previousPlannedDate?: string;
        };
        TaskDescriptionDocument: {
            content?: components["schemas"]["JsonNode"];
            /** Format: int32 */
            schemaVersion?: number;
        };
        TaskEvidence: {
            /** Format: date */
            completedAt?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            id?: number;
            /** Format: date */
            plannedDate?: string;
            /** Format: int64 */
            projectId?: number;
            projectImageUrl?: string;
            projectTitle?: string;
            status?: string;
            title?: string;
        };
        TaskMutation: {
            affectedProjectIds?: number[];
            /** Format: date */
            plannedDate?: string;
            /** Format: date */
            previousPlannedDate?: string;
            task?: components["schemas"]["TaskView"];
        };
        TaskView: {
            column?: components["schemas"]["ColumnLink"];
            /** Format: int64 */
            columnId?: number;
            /** Format: date */
            completedAt?: string;
            /** Format: date-time */
            createdAt?: string;
            description?: string;
            descriptionDoc?: components["schemas"]["TaskDescriptionDocument"];
            descriptionText?: string;
            /** Format: date */
            dueDate?: string;
            /** Format: int64 */
            id?: number;
            labels?: components["schemas"]["LabelView"][];
            location?: components["schemas"]["Location"];
            /** Format: int64 */
            milestoneId?: number;
            objective?: components["schemas"]["ObjectiveLink"];
            /** Format: int64 */
            objectiveId?: number;
            /** Format: date */
            plannedDate?: string;
            /** Format: int32 */
            position?: number;
            /** @enum {string} */
            priority?: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE";
            project?: components["schemas"]["ProjectLink"];
            /** Format: int64 */
            projectId?: number;
            /** Format: time-local */
            startTime?: string;
            /** @enum {string} */
            status?: "BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED";
            title?: string;
            /** Format: int64 */
            userId?: number;
            /** Format: int64 */
            version?: number;
        };
        TasksCompletedByTimeRangeDTO: {
            /** Format: int32 */
            completed?: number;
            /** Format: date */
            date?: string;
        };
        Update: {
            /** Format: int64 */
            goalId?: number;
            /** Format: int64 */
            milestoneId?: number;
            name: string;
            /** Format: time-local */
            startTime?: string;
            /** Format: int64 */
            version: number;
            weekdays?: number[];
            /** Format: int32 */
            weeklyTarget?: number;
        };
        Upload: {
            contentType?: string;
            /** Format: uuid */
            id?: string;
            kind?: string;
        };
        UserPreferencesDTO: {
            notifications?: boolean;
            sound?: boolean;
            taskView?: string;
            theme?: string;
        };
        UserRoleTotals: {
            /** Format: int64 */
            admins?: number;
            /** Format: int64 */
            total?: number;
            /** Format: int64 */
            users?: number;
        };
        UserView: {
            /** Format: date-time */
            createdAt?: string;
            email?: string;
            /** Format: int64 */
            id?: number;
            name?: string;
            phoneNumber?: string;
            profileImageUrl?: string;
            /** @enum {string} */
            role?: "USER" | "ADMIN";
            userPreferences?: components["schemas"]["Preferences"];
        };
        Valuation: {
            amount?: number;
            /** Format: date-time */
            createdAt?: string;
            /** Format: int64 */
            id?: number;
            /** Format: int64 */
            investmentId?: number;
            /** Format: date */
            valuedOn?: string;
            /** Format: int64 */
            version?: number;
        };
        ValuationInput: {
            amount: number;
            /** Format: date */
            valuedOn: string;
        };
        Version: {
            /** Format: int64 */
            version: number;
        };
        VisitInput: {
            /** Format: int64 */
            resourceId?: number;
            /** @enum {string} */
            type?: "TASK" | "PROJECT";
        };
        WeeklyResponse: {
            /** Format: int64 */
            completedTasks?: number;
            /** Format: date */
            endDate?: string;
            /** Format: date */
            startDate?: string;
            timezone?: string;
            /** Format: int64 */
            totalTasks?: number;
        };
    };
    responses: {
        /** @description Erro em Problem Details. Trate o erro pelo campo code e mostre detail ao usuário. */
        Problem: {
            headers: {
                /** @description O mesmo valor de traceId. */
                "X-Request-Id"?: string;
                [name: string]: unknown;
            };
            content: {
                "application/problem+json": components["schemas"]["ApiProblem"];
            };
        };
    };
    parameters: never;
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    McpMetadataController_resource: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": {
                        [key: string]: unknown;
                    };
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpMetadataController_resource_mcp: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": {
                        [key: string]: unknown;
                    };
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    AuthController_csrf: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["CsrfView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    AuthController_login: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LoginRequest"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    AuthController_logout: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description No Content */
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    AuthController_me: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseEntertainmentCollection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentCollectionInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                collectionId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollectionDetail"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_rename: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                collectionId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentCollectionInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                collectionId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_addItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                collectionId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentCollectionItemInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_removeItem: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                collectionId: number;
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollectionDetail"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCollectionController_reorder: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                collectionId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentCollectionOrder"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentCollectionDetail"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCatalogController_discover: {
        parameters: {
            query: {
                type: "MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK";
                genre?: ("ACTION" | "ADVENTURE" | "ANIMATION" | "BIOGRAPHY" | "COMEDY" | "COMICS" | "CRIME" | "DOCUMENTARY" | "DRAMA" | "FAMILY" | "FANTASY" | "FICTION" | "FIGHTING" | "HISTORY" | "HORROR" | "INDIE" | "MUSIC" | "MYSTERY" | "PLATFORM" | "POETRY" | "PUZZLE" | "RACING" | "ROMANCE" | "RPG" | "SCIENCE_FICTION" | "SHOOTER" | "SIMULATION" | "SPORTS" | "STRATEGY" | "THRILLER" | "WAR" | "WESTERN" | "OTHER")[];
                decade?: "DECADE_2020" | "DECADE_2010" | "DECADE_2000" | "DECADE_1990" | "EARLIER";
                ageRating?: ("L" | "AGE_10" | "AGE_12" | "AGE_14" | "AGE_16" | "AGE_18")[];
                platform?: ("PC" | "PLAYSTATION_5" | "XBOX_SERIES" | "NINTENDO_SWITCH_2")[];
                ratingMin?: number;
                ratingMax?: number;
                runtimeMin?: number;
                runtimeMax?: number;
                order?: "POPULARITY" | "RATING" | "RELEASE" | "TITLE" | "RELEVANCE";
                direction?: "ASC" | "DESC";
                page?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentDiscoverResult"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCatalogController_discoverSources: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentDiscoverSource"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentHistoryController_list: {
        parameters: {
            query?: {
                from?: string;
                to?: string;
                type?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
                q?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseEntertainmentHistoryRecord"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentHistoryController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                recordId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentHistoryController_redate: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                recordId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentRedateRecord"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentHistoryRecord"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCatalogController_resolve: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ResolveMediaItem"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["MediaItemView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_list: {
        parameters: {
            query?: {
                type?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
                status?: ("PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED")[];
                favorite?: boolean;
                pinned?: boolean;
                ratingMin?: number;
                ratingMax?: number;
                startedFrom?: string;
                startedTo?: string;
                finishedFrom?: string;
                finishedTo?: string;
                activeSince?: string;
                q?: string;
                collection?: number;
                sort?: "ACTIVITY" | "ADDED" | "TITLE" | "RELEASE" | "RATING" | "EXTERNAL_RATING" | "PROGRESS";
                direction?: "ASC" | "DESC";
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseEntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_add: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentAddLibraryEntry"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntryDetail"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_patch: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentPatchLibraryEntry"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_startCycle: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_discardCycle: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
                cycleId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_patchCycle: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
                cycleId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentPatchConsumptionCycle"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentQuoteController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                entryId: number;
                cycleId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentQuoteInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentQuote"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_episodes: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentEpisodeGuide"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_markEpisodes: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentMarkEpisodes"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_unmarkEpisode: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
                season: number;
                episode: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_addGameSession: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentGameSessionInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentQuoteController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseEntertainmentQuote"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentQuoteController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
                quoteId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentQuoteInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentQuote"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentQuoteController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                entryId: number;
                quoteId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_addReadingSession: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentReadingSessionInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_deleteRecord: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
                recordId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_related: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentRelated"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_watch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EntertainmentWatchInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentLibraryEntry"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentLibraryController_watchProviders: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                entryId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentWatchProviders"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentPickController_pick: {
        parameters: {
            query?: {
                type?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
                status?: ("PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED")[];
                genre?: string[];
                maxMinutes?: number;
                minRating?: number;
                yearFrom?: number;
                yearTo?: number;
                platform?: string[];
                collection?: number;
                exclude?: number[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentPick"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentPickController_pool: {
        parameters: {
            query?: {
                type?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
                status?: ("PLANNED" | "IN_PROGRESS" | "COMPLETED" | "DROPPED")[];
                genre?: string[];
                maxMinutes?: number;
                minRating?: number;
                yearFrom?: number;
                yearTo?: number;
                platform?: string[];
                collection?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentPickPool"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCatalogController_releases: {
        parameters: {
            query: {
                /** @example 2026-03 */
                month: string;
                view?: "POPULAR" | "MY_LIST";
                types?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentReleaseCalendar"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentCatalogController_search: {
        parameters: {
            query: {
                q: string;
                types?: ("MOVIE" | "SERIES" | "ANIME" | "GAME" | "BOOK")[];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentSearchResult"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    EntertainmentSummaryController_summary: {
        parameters: {
            query?: {
                period?: "MONTH" | "YEAR" | "ALL";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntertainmentSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_getAllEntries: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
                sortBy?: string;
                direction?: string;
                startDate?: string;
                endDate?: string;
                tagId?: number;
                search?: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseEntryDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_createEntry: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FinancialEntryInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntryDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_countEntries: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": number;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_getRecurringEntries: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntryDTO"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_getEntry: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntryDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_updateEntry: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FinancialEntryInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["EntryDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    FinancialEntryController_deleteEntry: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseInvestment"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Create"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_movements: {
        parameters: {
            query?: {
                investmentId?: number;
                type?: "CONTRIBUTION" | "WITHDRAWAL" | "INCOME";
                startDate?: string;
                endDate?: string;
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseMovement"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_summary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["InvestmentSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Investment"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_delete: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_patch: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["InvestmentPatch"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_addMovement: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MovementInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_replaceMovement: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
                movementId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MovementInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_deleteMovement: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
                movementId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_valuations: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseValuation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_addValuation: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ValuationInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_replaceValuation: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
                valuationId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ValuationInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    InvestmentController_deleteValuation: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
                valuationId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_getAllTags: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagDTO"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_createTag: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TagDTO"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_getCustomTags: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagDTO"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_getDefaultTags: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagDTO"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_getTag: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_updateTag: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["TagDTO"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TagDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TagController_deleteTag: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateGoal"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_summary: {
        parameters: {
            query?: {
                windowDays?: number;
                attentionDays?: number;
                goalId?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["GoalSummaryResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_tree: {
        parameters: {
            query?: {
                windowDays?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["GoalTreeResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["GoalDeletion"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_patch: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchGoal"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["GoalView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_createMilestone: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateMilestone"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_orderMilestones: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderMilestones"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["MilestoneView"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_deleteMilestone: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
                milestoneId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["MilestoneDeletion"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    GoalController_patchMilestone: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
                milestoneId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchMilestone"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["MilestoneView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_summary: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HabitSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HabitInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_occurrences: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HabitOccurrence"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_update: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Update"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_archive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Version"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_execution: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
                date: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Execution"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_pause: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PauseInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_resumePause: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                userId: number;
                id: number;
                startDate: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HabitController_unarchive: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Version"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Habit"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_day: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                date: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthDietDay"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_adjust: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                date: string;
                meal: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthDietMealInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthDietDay"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_add: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                date: string;
                meal: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthDietItemInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthDietDay"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_answer: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                date: string;
                meal: "BREAKFAST" | "LUNCH" | "SNACK" | "DINNER" | "SUPPER";
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthMealStatusInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthDietDay"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_choosePlan: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                date: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthDayPlanInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthDietDay"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_drink: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                date: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWaterInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWaterLog"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_pending: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthPendingMeals"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthMealPlanController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthMealPlan"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthMealPlanController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthMealPlanInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthMealPlan"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthMealPlanController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                planId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthMealPlan"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthMealPlanController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                planId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthMealPlanInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthMealPlan"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthMealPlanController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                planId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthDiaryController_removeWater: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                waterId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthOverviewController_evolution: {
        parameters: {
            query?: {
                startDate?: string;
                endDate?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthEvolution"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthExerciseController_list: {
        parameters: {
            query?: {
                q?: string;
                muscle?: "CHEST" | "BACK" | "SHOULDERS" | "BICEPS" | "TRICEPS" | "QUADS" | "HAMSTRINGS" | "GLUTES" | "CALVES" | "CORE";
                role?: "PRIMARY" | "SECONDARY";
                equipment?: "BARBELL" | "DUMBBELL" | "MACHINE" | "CABLE" | "KETTLEBELL" | "BAND" | "BODYWEIGHT" | "OTHER";
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseHealthExerciseSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthExerciseController_catalogExercise: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCatalogExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthExerciseController_annotate: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthExerciseNoteInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthExerciseNote"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthExerciseInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_photo: {
        parameters: {
            query?: {
                owner?: number;
                expires?: number;
                signature?: string;
            };
            header?: never;
            path: {
                photoId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": string;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthExerciseInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_annotate: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthExerciseNoteInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthExerciseNote"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_putPhoto: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
                position: "START" | "END";
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthCustomExerciseController_removePhoto: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                exerciseId: number;
                position: "START" | "END";
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomExercise"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_search: {
        parameters: {
            query: {
                q: string;
                external?: boolean;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthFoodSearch"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseHealthCustomFood"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthCustomFoodInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomFood"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                foodId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomFood"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                foodId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthCustomFoodInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCustomFood"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                foodId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthFoodController_recent: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRecentFoods"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseHealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthSavedMealInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_photo: {
        parameters: {
            query?: {
                owner?: number;
                expires?: number;
                signature?: string;
            };
            header?: never;
            path: {
                photoId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": string;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                mealId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                mealId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthSavedMealInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                mealId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_putPhoto: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                mealId: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "multipart/form-data": {
                    /** Format: binary */
                    file: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSavedMealController_removePhoto: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                mealId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSavedMeal"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthProfileController_get: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthProfile"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthProfileController_save: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthProfileInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthProfile"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthProfileController_dismissInvite: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthProfile"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthProfileController_preview: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthProfileInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthPlan"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthOverviewController_summary: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthWeightController_list: {
        parameters: {
            query?: {
                startDate?: string;
                endDate?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWeightHistory"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthWeightController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWeightInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWeight"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthWeightController_preview: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWeightInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWeightPreview"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthWeightController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                weightId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWeightEdit"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWeight"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthWeightController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                weightId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_recovery: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRecovery"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_suggestions: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutineTemplate"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_list: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutine"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthRoutineInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutine"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                routineId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutine"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_edit: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                routineId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthRoutineInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutine"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                routineId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthRoutineController_activate: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                routineId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthRoutine"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_history: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseHealthWorkoutSessionSummary"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_start: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWorkoutSessionInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_current: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthCurrentWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                sessionId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_arrangeExercises: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthSessionArrangement"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_addExercises: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                sessionId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthSessionExercisesInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_swapExercise: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
                sessionExerciseId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthSessionExerciseSwap"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_removeExercise: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
                sessionExerciseId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSession"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_addSet: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                sessionId: number;
                sessionExerciseId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWorkoutSetInput"];
            };
        };
        responses: {
            /** @description Created */
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSet"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_finish: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSessionEnd"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_writeSet: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
                setId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["HealthWorkoutSetInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["HealthWorkoutSet"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    HealthSessionController_removeSet: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                sessionId: number;
                setId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_summary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["McpAuthorizationRequest"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_decision: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Decision"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": {
                        [key: string]: string;
                    };
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_list: {
        parameters: {
            query?: {
                page?: number;
                pageSize?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageConnection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_detail: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Connection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_patch: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["McpConnectionPatch"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Connection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_events: {
        parameters: {
            query?: {
                page?: number;
                pageSize?: number;
                from?: string;
                to?: string;
                result?: string;
            };
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageMapStringObject"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_revoke: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Revoke"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Connection"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    McpController_setup: {
        parameters: {
            query: {
                client: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": {
                        [key: string]: unknown;
                    };
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    NotificationController_clearAll: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    NotificationController_getLast5Notifications: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["NotificationDTO"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    NotificationController_markAllNotificationAsRead: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["NotificationUpdateCountDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    NotificationController_markAsRead: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                notificationId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_list: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
                sortBy?: string;
                direction?: "ASC" | "DESC";
                includeArchived?: boolean;
                search?: string;
                favorite?: boolean;
                mode?: "SIMPLE" | "DEVELOPMENT";
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateProject"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_list_all: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
                sortBy?: string;
                direction?: "ASC" | "DESC";
                includeArchived?: boolean;
                search?: string;
                favorite?: boolean;
                mode?: "SIMPLE" | "DEVELOPMENT";
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_sidebar: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SidebarProject"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_summary: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectTotals"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_patch: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchProject"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_activity: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectActivityPage"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_archive: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ArchiveChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_board: {
        parameters: {
            query?: {
                objectiveId?: number;
                planning?: string;
                overdue?: boolean;
                open?: boolean;
                status?: ("BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED")[];
                priority?: ("LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE")[];
                search?: string;
                labelId?: number;
                dateField?: string;
                startDate?: string;
                endDate?: string;
            };
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BoardResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_defaults: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BoardDefaults"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BoardConfigMutation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_column: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateColumn"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_order: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OrderColumns"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BoardConfigMutation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_patchColumn: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
                columnId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchColumn"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["BoardConfigMutation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_removeColumn: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
                columnId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RemoveColumn"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ColumnRemoval"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_preview: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["DeletionPreview"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_favorite: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["FavoriteChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_mode: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ModeChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_objective: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateObjective"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_deleteObjective: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
                "X-Project-Version"?: number;
            };
            path: {
                id: number;
                objectiveId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ObjectiveDeletion"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_patchObjective: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
                objectiveId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchObjective"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ObjectiveMutation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    ProjectController_picture: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    /** Format: binary */
                    projectImage: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProjectView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_activity: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Activity"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_getStatistics: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["StatisticsDashboardDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_finance: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Finance"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_planning: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Planning"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_streak: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Streak"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    StatisticsController_tasks: {
        parameters: {
            query: {
                kind: string;
                startDate: string;
                endDate: string;
                projectId?: number;
                unassigned?: boolean;
                page?: number;
                size?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseTaskEvidence"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_getDashboardStats: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SupportDashboardStatsDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_getAllTicketsAdmin: {
        parameters: {
            query?: {
                status?: "OPEN" | "IN_PROGRESS" | "CLOSED";
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseSupportTicketView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_getTicketById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                ticketId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SupportTicketView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_updateTicketPriority: {
        parameters: {
            query: {
                priority: number;
            };
            header?: never;
            path: {
                ticketId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SupportTicketView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_updateTicketStatus: {
        parameters: {
            query: {
                status: "OPEN" | "IN_PROGRESS" | "CLOSED";
            };
            header?: never;
            path: {
                ticketId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SupportTicketView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_createSupportTicket: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SupportTicketDTO"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["SupportTicketView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    SupportController_countOpenTickets: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": number;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskLabelController_list: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["LabelView"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskLabelController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LabelInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskLabelController_update: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LabelInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["LabelView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskLabelController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskAttachmentController_download: {
        parameters: {
            query?: {
                owner?: number;
                expires?: number;
                signature?: string;
            };
            header?: never;
            path: {
                taskId: number;
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": string;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_day: {
        parameters: {
            query: {
                date: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["DayResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateTask"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_all: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
                sortBy?: string;
                direction?: "ASC" | "DESC";
                status?: ("BACKLOG" | "PENDING" | "ON_DOING" | "CANCELLED" | "CONCLUDED")[];
                priority?: ("LOW" | "MEDIUM" | "HIGH" | "URGENT" | "NONE")[];
                labelId?: number;
                search?: string;
                projectId?: number;
                dateField?: string;
                startDate?: string;
                endDate?: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseTaskView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_planningCount: {
        parameters: {
            query: {
                date: string;
                excludeTaskId?: number;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PlanningCount"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_range: {
        parameters: {
            query: {
                startDate: string;
                endDate: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["RangeResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_weekly: {
        parameters: {
            query?: {
                startDate?: string;
                endDate?: string;
            };
            header?: never;
            path: {
                userId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["WeeklyResponse"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_get: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaskView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_retiredPut: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
                "X-Project-Version"?: number;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaskDeletion"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskController_patch: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PatchTask"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["TaskMutation"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskAttachmentController_upload: {
        parameters: {
            query: {
                kind: string;
            };
            header?: never;
            path: {
                taskId: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["Upload"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    TaskAttachmentController_link: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                taskId: number;
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["DownloadLink"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_getUserByEmail: {
        parameters: {
            query: {
                email: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_getAllUsers: {
        parameters: {
            query?: {
                page?: number;
                size?: number;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["PageResponseUserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_getUserTotals: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserRoleTotals"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_updateUserRole: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                userId: number;
                role: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_saveUser: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["Register"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_getUserById: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_deleteUser: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_updatePhoneNumber: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PhoneNumberChange"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_uploadProfileAvatar: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    /** Format: binary */
                    profileImage: string;
                };
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["ProfileImage"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_getUserPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserPreferencesDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    UserController_updateUserPreferences: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UserPreferencesDTO"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["UserPreferencesDTO"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_links: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["LinkView"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_create: {
        parameters: {
            query?: never;
            header?: {
                "Idempotency-Key"?: string;
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LinkInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": Record<string, never>;
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_delete: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_update: {
        parameters: {
            query?: never;
            header?: {
                "If-Match"?: string;
            };
            path: {
                id: number;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LinkInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["LinkView"];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_recents: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "*/*": components["schemas"]["RecentView"][];
                };
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
    WorkHomeController_visit: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["VisitInput"];
            };
        };
        responses: {
            /** @description OK */
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            "4XX": components["responses"]["Problem"];
            "5XX": components["responses"]["Problem"];
        };
    };
}
