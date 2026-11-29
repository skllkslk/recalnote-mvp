package com.recallnote.core.identity.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Objects;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

@Entity
@Table(name = "user_profile")
public class UserProfile {
    @Id private String userId;
    private String displayName;
    private String occupation;
    private String currentGoal;
    private String experienceSummary;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "interests_json", columnDefinition = "jsonb")
    private String interests;
    private String useCase;
    private boolean onboardingCompleted;

    protected UserProfile() {}

    public Map<String, Object> response() {
        var result = new LinkedHashMap<String, Object>();
        result.put("displayName", displayName);
        result.put("occupation", Objects.toString(occupation, ""));
        result.put("currentGoal", currentGoal);
        result.put("experienceSummary", experienceSummary);
        result.put("interests", interests);
        result.put("useCase", useCase);
        result.put("onboardingCompleted", onboardingCompleted);
        return result;
    }
}
