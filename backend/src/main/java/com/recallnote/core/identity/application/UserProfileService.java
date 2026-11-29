package com.recallnote.core.identity.application;

import com.recallnote.core.identity.domain.UserProfile;
import com.recallnote.core.identity.persistence.UserProfileRepository;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class UserProfileService {
    private final UserProfileRepository profiles;

    public UserProfileService(UserProfileRepository profiles) {
        this.profiles = profiles;
    }

    @Transactional(readOnly = true)
    public Map<String, Object> get(String userId) {
        return profiles.findById(userId).map(UserProfile::response).orElseGet(() -> Map.of(
                "displayName", "", "occupation", "", "currentGoal", "", "experienceSummary", "",
                "interests", "[]", "useCase", "CAREER"));
    }

    @Transactional
    public void update(String id, String name, String occupation, String goal, String summary, String interests, String useCase) {
        profiles.upsert(id, name, occupation, goal, summary, interests, useCase);
    }
}
