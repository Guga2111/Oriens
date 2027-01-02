package com.oriens.oriens_api.health.application;

import java.util.List;
import java.util.Map;

/** Conditions over a {@code search_text} column. The words travel only as parameters. */
final class SearchSql {
    private SearchSql() {}

    /** Holds when the column has every word, and adds each one to the parameters. */
    static String every(String column, List<String> words, Map<String, Object> params) {
        StringBuilder where = new StringBuilder();
        for (int i = 0; i < words.size(); i++) {
            params.put("term" + i, "%" + escape(words.get(i)) + "%");
            where.append(" and ").append(column).append(" like :term").append(i).append(" escape '\\'");
        }
        return where.toString();
    }

    static String escape(String value) {
        return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_");
    }
}
