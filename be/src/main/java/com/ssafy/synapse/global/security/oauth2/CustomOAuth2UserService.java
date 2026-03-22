package com.ssafy.synapse.global.security.oauth2;

import com.ssafy.synapse.domain.user.entity.User;
import com.ssafy.synapse.domain.user.repository.UserRepository;
import com.ssafy.synapse.global.enums.SocialType;
import com.ssafy.synapse.global.security.userdetails.CustomUserDetails;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.client.userinfo.DefaultOAuth2UserService;
import org.springframework.security.oauth2.client.userinfo.OAuth2UserRequest;
import org.springframework.security.oauth2.core.OAuth2AuthenticationException;
import org.springframework.security.oauth2.core.user.OAuth2User;
import org.springframework.stereotype.Service;

import java.util.Optional;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class CustomOAuth2UserService extends DefaultOAuth2UserService {

    private final UserRepository userRepository;

    @Override
    public OAuth2User loadUser(OAuth2UserRequest userRequest) throws OAuth2AuthenticationException {
        OAuth2User oAuth2User = super.loadUser(userRequest);

        String registrationId = userRequest.getClientRegistration().getRegistrationId();
        SocialType socialType = getSocialType(registrationId);

        OAuth2UserInfo oAuth2UserInfo = getOAuth2UserInfo(registrationId, oAuth2User);

        if (oAuth2UserInfo == null) {
            log.error("지원하지 않는 소셜 로그인입니다. registrationId : {}", registrationId);
            throw new OAuth2AuthenticationException("지원하지 않는 소셜 로그인입니다.");
        }

        String socialUserId = oAuth2UserInfo.getProviderId();
        String email = oAuth2UserInfo.getEmail();
        String name = oAuth2UserInfo.getName();

        // 카카오처럼 이메일 수집 권한이 없어 null로 올 경우를 대비한 더미 이메일 생성 로직
        if (email == null || email.isBlank()) {
            email = socialType.name().toLowerCase() + "_" + socialUserId + "@social.synapse.com";
        }

        // DB에서 socialType과 socialUserId로 조회
        Optional<User> optionalUser = userRepository.findBySocialTypeAndSocialUserId(socialType, socialUserId);
        
        User user;
        if (optionalUser.isPresent()) {
            user = optionalUser.get();
            // 기존 유저: 이름이나 이메일이 바뀌었을 때 업데이트 로직 (생략가능)
        } else {
            // 신규 유저 생성
            String generatedNickname = name != null ? name + "_" + UUID.randomUUID().toString().substring(0, 4) 
                                                    : "User_" + UUID.randomUUID().toString().substring(0, 8);
            
            user = User.builder()
                    .email(email)
                    .nickname(generatedNickname)
                    .socialType(socialType)
                    .socialUserId(socialUserId)
                    // 비밀번호는 소셜 로그인에서 사용하지 않으므로 더미값 또는 null을 넣습니다.(Entity에서 null 허용 시)
                    .password(UUID.randomUUID().toString()) 
                    .build();
            userRepository.save(user);
        }

        return new CustomUserDetails(user, oAuth2User.getAttributes());
    }

    private SocialType getSocialType(String registrationId) {
        if ("google".equalsIgnoreCase(registrationId)) {
            return SocialType.GOOGLE;
        } else if ("kakao".equalsIgnoreCase(registrationId)) {
            return SocialType.KAKAO;
        }
        return SocialType.NONE;
    }

    private OAuth2UserInfo getOAuth2UserInfo(String registrationId, OAuth2User oAuth2User) {
        if ("google".equalsIgnoreCase(registrationId)) {
            return new GoogleOAuth2UserInfo(oAuth2User.getAttributes());
        } else if ("kakao".equalsIgnoreCase(registrationId)) {
            return new KakaoOAuth2UserInfo(oAuth2User.getAttributes());
        }
        return null;
    }
}
