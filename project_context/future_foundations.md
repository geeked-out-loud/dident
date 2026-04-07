# Future Foundations

## Potential Extensions

### 1. Decentralized Storage
- IPFS for credential storage
- Removes dependency on local storage

### 2. Multi-Issuer System
- Multiple trusted entities issuing credentials
- Introduces trust graph

### 3. Advanced Revocation Model
- Cross-service or issuer-hosted revocation status checks
- Revocation list signatures and sync strategy
- Time-bounded suspension and reinstatement policies

### 4. Zero-Knowledge Proofs
- Share claims without revealing full data
- Example: age verification without DOB

### 5. Mobile Wallet
- Native app for identity management
- Better security and UX

---

## Scalability Considerations

- Stateless authentication already scalable
- Credential verification cost increases with complexity
- Audit log growth requires retention and archival strategy
- In-memory rate limiter should move to shared/distributed store in multi-instance deployments

---

## Constraints for Future Work

- Requires deeper cryptography knowledge
- Likely needs external libraries or services
- May exceed student project scope