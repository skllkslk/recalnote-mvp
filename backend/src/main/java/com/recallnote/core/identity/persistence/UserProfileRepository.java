package com.recallnote.core.identity.persistence;

import com.recallnote.core.identity.domain.UserProfile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface UserProfileRepository extends JpaRepository<UserProfile, String> {
    @Modifying
    @Query(value = """
            insert into user_profile(user_id, display_name, occupation, current_goal, experience_summary, interests_json, use_case, onboarding_completed)
            values (:id, :name, :occupation, :goal, :summary, cast(:interests as jsonb), :useCase, true)
            on conflict (user_id) do update set display_name=excluded.display_name, occupation=excluded.occupation,
                current_goal=excluded.current_goal, experience_summary=excluded.experience_summary,
                interests_json=excluded.interests_json, use_case=excluded.use_case, onboarding_completed=true
            """, nativeQuery = true)
    void upsert(String id, String name, String occupation, String goal, String summary, String interests, String useCase);
}
