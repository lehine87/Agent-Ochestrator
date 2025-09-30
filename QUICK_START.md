# 🚀 Quick Start Guide

## 빠른 환경 설정

### 1단계: 의존성 설치
```bash
npm install
npm install dotenv js-yaml  # 환경 변수 관리용
```

### 2단계: 환경 변수 설정

#### 옵션 A: 대화형 설정 (권장)
```bash
node scripts/setup-env.js
```

#### 옵션 B: 수동 설정
```bash
# .env 파일 생성
cp .env.example .env

# .env 파일 수정 - 아래 필수 값들 입력
```

### 3단계: 필수 환경 변수

**.env 파일에 다음 값들을 설정하세요:**

```bash
# Plane 설정 (plane.so 계정 필요)
PLANE_API_KEY=plane_api_your-key-here
PLANE_WORKSPACE_SLUG=your-workspace-slug

# GitHub 설정 (Personal Access Token)
GITHUB_TOKEN=ghp_your-github-token
GITHUB_OWNER=lehine87
GITHUB_REPO=Agent-Ochestrator

# Claude 설정 (Anthropic API 키)
ANTHROPIC_API_KEY=sk-ant-your-anthropic-key
```

### 4단계: MCP 서버 설치
```bash
# uvx 설치 (MCP 서버 관리용)
curl -LsSf https://astral.sh/uv/install.sh | sh
# Windows: powershell -c "irm https://astral.sh/uv/install.ps1 | iex"

# MCP 서버들 설치
uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server
uvx --from git+https://github.com/oraios/serena serena
```

### 5단계: 환경 검증
```bash
node scripts/validate-env.js
```

### 6단계: 시작!
```bash
# 타입스크립트 컴파일
npm run build

# 환경 검증 후 시작
npm run validate-env

# 오케스트레이션 실행
npm run orchestrate
```

## 🔑 API 키 발급 방법

### Plane API 키
1. [Plane.so](https://plane.so) 가입
2. 워크스페이스 생성
3. Profile Settings → API Tokens → Generate New Token
4. 토큰 복사 (plane_api_로 시작)

### GitHub Personal Access Token
1. [GitHub Settings](https://github.com/settings/tokens/new) 이동
2. 토큰 이름: "Agent Orchestrator"
3. 스코프 선택:
   - ✅ repo (전체 저장소 권한)
   - ✅ read:org (조직 읽기)
   - ✅ project (프로젝트 읽기/쓰기)
4. Generate token 클릭 후 복사 (ghp_로 시작)

### Anthropic API 키
1. [Anthropic Console](https://console.anthropic.com/) 가입
2. API Keys → Create Key
3. 키 복사 (sk-ant-로 시작)

## 🚨 문제 해결

### 환경 변수가 인식되지 않는 경우
```bash
# .env 파일 확인
cat .env

# 권한 확인 (Unix/Linux/macOS)
chmod 600 .env
```

### MCP 연결 실패
```bash
# MCP 서버 상태 확인
ps aux | grep mcp

# 재시작
killall plane-mcp-server
uvx --from git+https://github.com/makeplane/plane-mcp-server plane-mcp-server start
```

### API 연결 테스트
```bash
# Plane 연결 테스트
curl -H "Authorization: Bearer $PLANE_API_KEY" \
     "https://api.plane.so/api/v1/users/me/"

# GitHub 연결 테스트
curl -H "Authorization: token $GITHUB_TOKEN" \
     "https://api.github.com/user"
```

## 📚 추가 문서

- 자세한 환경 설정: `Docs/environment-setup.md`
- Plane MCP 통합: `Docs/plane-mcp-integration.md`
- 구현 계획: `Docs/implementation-plan.md`

## 🎯 다음 단계

환경 설정이 완료되면:
1. `npm run orchestrate` - 전체 오케스트레이션 실행
2. `npm run agent` - 특정 서브에이전트 실행
3. `npm run report` - 보고서 생성

문제가 있으면 GitHub Issues에 문의하세요!