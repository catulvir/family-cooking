package com.familycooking.tracker.auth

import com.familycooking.tracker.users.UserAccountService
import org.junit.jupiter.api.Test
import org.mockito.Mockito.mock
import org.mockito.Mockito.verify
import org.mockito.Mockito.verifyNoInteractions
import org.springframework.boot.DefaultApplicationArguments
import org.springframework.boot.test.context.runner.ApplicationContextRunner
import org.springframework.boot.ApplicationRunner
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer

class BootstrapAdminTest {
    private val accounts = mock(UserAccountService::class.java)

    private fun start(vararg settings: String) {
        ApplicationContextRunner()
            .withInitializer(ConfigDataApplicationContextInitializer())
            .withUserConfiguration(BootstrapAdmin::class.java)
            .withBean(UserAccountService::class.java, { accounts })
            .withPropertyValues(*settings)
            .run { it.getBean(ApplicationRunner::class.java).run(DefaultApplicationArguments()) }
    }

    @Test
    fun `configured email and password bootstrap the administrator`() {
        start("BOOTSTRAP_ADMIN_EMAIL=cook@example.com", "BOOTSTRAP_ADMIN_PASSWORD=temporary-password")
        verify(accounts).bootstrapAdministrator("cook@example.com", "temporary-password")
    }

    @Test
    fun `a password without an email never creates an account`() {
        start("BOOTSTRAP_ADMIN_PASSWORD=temporary-password")
        verifyNoInteractions(accounts)
    }
}
