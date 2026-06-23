import { Module } from '@nestjs/common'
import { AuditModule } from '../audit/audit.module'
import { AuthzModule } from '../authz/authz.module'
import { DomainTxModule } from '../domain/domain-tx.module'
import { InfraModule } from '../infra.module'
import { OrderSessionModule } from '../order-session/order-session.module'
import { OfferClaimService } from './offer-claim.service'
import { OfferController } from './offer.controller'
import { OfferDiscoveryService } from './offer-discovery.service'
import { VenueOfferService } from './venue-offer.service'

@Module({
  imports: [InfraModule, AuthzModule, AuditModule, DomainTxModule, OrderSessionModule],
  controllers: [OfferController],
  providers: [VenueOfferService, OfferClaimService, OfferDiscoveryService],
  exports: [VenueOfferService, OfferClaimService, OfferDiscoveryService],
})
export class OfferModule {}
