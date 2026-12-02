package com.bookhive.service;

import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;

public final class SearchPaging {
    private SearchPaging() {}

    /** Resolves client-selected columns against a per-entity allowlist and gives ties a stable order. */
    public static PageRequest of(int page, int size, String sort, String direction, String thenBy,
                                 Set<String> allowed, String fallback) {
        String first = allowed.contains(sort) ? sort : fallback;
        var dir = "desc".equalsIgnoreCase(direction) ? Sort.Direction.DESC : Sort.Direction.ASC;
        List<Sort.Order> orders = new ArrayList<>();
        orders.add(new Sort.Order(dir, first));
        if (thenBy != null && allowed.contains(thenBy) && !thenBy.equals(first)) {
            orders.add(Sort.Order.asc(thenBy));
        }
        if (orders.stream().noneMatch(order -> order.getProperty().equals("id"))) {
            orders.add(Sort.Order.asc("id"));
        }
        int limit = List.of(10, 20, 50, 100).contains(size) ? size : 10;
        return PageRequest.of(Math.max(0, page), limit, Sort.by(orders));
    }
}
